import { randomUUID } from "node:crypto";
import type { TransacaoExtrato } from "@prumo/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
let contaId: string;
let despesaId: string;
let receitaId: string;

const transacao = (fitid: string, data: string, valor: string, memo: string) =>
  `<STMTTRN><DTPOSTED>${data}<TRNAMT>${valor}<FITID>${fitid}<MEMO>${memo}</STMTTRN>`;
const OFX = `OFXHEADER:100\nCHARSET:1252\n<OFX><BANKTRANLIST>${[
  transacao("A1", "20261205", "-45.90", "PADARIA"),
  transacao("A2", "20261207", "-200.00", "CONTA DE LUZ"),
  transacao("A3", "20261208", "1500.00", "PIX SALARIO"),
].join("")}</BANKTRANLIST></OFX>`;

const categoria = async (nome: string, tipo: string) =>
  (
    await api
      .post("/api/categorias")
      .send({ nome, tipo, paiId: null, icone: "outros", cor: "azul", ativa: true })
  ).body.id as string;

const lancar = (dados: object) =>
  api
    .post("/api/lancamentos")
    .set("Idempotency-Key", randomUUID())
    .send({
      natureza: "despesa",
      categoriaId: despesaId,
      pessoaId: null,
      classificacao: "variavel",
      observacao: null,
      pagamento: null,
      ...dados,
    });

const previa = () =>
  api
    .post(`/api/importacao/ofx?contaId=${contaId}`)
    .set("Content-Type", "application/octet-stream")
    .send(Buffer.from(OFX, "latin1"));

beforeEach(async () => {
  api = await entrar(criarApp());
  contaId = (
    await api.post("/api/contas").send({
      nome: "Corrente",
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial: 100000,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
    })
  ).body.id;
  despesaId = await categoria("Casa", "despesa");
  receitaId = await categoria("Salário", "receita");
  // Já lançada e paga: deve ser só ligada ao extrato.
  await lancar({
    descricao: "Padaria",
    data: "2026-12-05",
    parcelas: [{ vencimento: "2026-12-05", valor: 4590 }],
    pagamento: { contaId, formaPagamentoId: null, data: "2026-12-05" },
  });
  // Conta em aberto com o mesmo valor: deve ser paga pela importação.
  await lancar({
    descricao: "Luz",
    data: "2026-12-01",
    parcelas: [{ vencimento: "2026-12-06", valor: 20000 }],
  });
});

describe("importação de extrato (OFX)", () => {
  it("sugere ligar, pagar ou criar; confirma; e reimportar não duplica", async () => {
    const { body: transacoes } = await previa();
    expect(
      transacoes.map((t: { sugestao: { tipo: string } | null }) => t.sugestao?.tipo ?? null),
    ).toEqual(["vincular", "baixar", null]);

    const itens = (transacoes as TransacaoExtrato[]).map((t) => ({
      idExterno: t.idExterno,
      data: t.data,
      valor: t.valor,
      descricao: t.descricao,
      acao: t.sugestao?.tipo ?? "criar",
      categoriaId: t.sugestao ? null : receitaId,
      movimentacaoId: t.sugestao?.tipo === "vincular" ? t.sugestao.movimentacaoId : null,
      parcelaId: t.sugestao?.tipo === "baixar" ? t.sugestao.parcelaId : null,
    }));
    const confirmado = await api
      .post("/api/importacao/confirmar")
      .set("Idempotency-Key", randomUUID())
      .send({ contaId, itens });
    expect(confirmado.body).toEqual({ criados: 1, vinculados: 1, baixados: 1, ignorados: 0 });

    // 1000 − 45,90 (já estava) − 200 (luz paga agora) + 1500 (salário criado).
    expect((await api.get("/api/contas")).body[0].saldoAtual).toBe(225410);
    expect((await previa()).body.every((t: { jaImportada: boolean }) => t.jaImportada)).toBe(true);
  });

  it("criar exige categoria, e arquivo sem transações é recusado", async () => {
    const { body: transacoes } = await previa();
    const { idExterno, data, valor, descricao } = transacoes[2] as TransacaoExtrato;
    const sem = await api
      .post("/api/importacao/confirmar")
      .set("Idempotency-Key", randomUUID())
      .send({ contaId, itens: [{ idExterno, data, valor, descricao, acao: "criar" }] });
    expect(sem.status).toBe(422);
    const vazio = await api
      .post(`/api/importacao/ofx?contaId=${contaId}`)
      .set("Content-Type", "application/octet-stream")
      .send(Buffer.from("nada"));
    expect(vazio.status).toBe(422);
  });
});

describe("regras da importação", () => {
  it("sugere a categoria pela descrição, só do lado certo, e a mais específica vence", async () => {
    const mercado = await categoria("Padaria e mercado", "despesa");
    const salario = await categoria("Salário da regra", "receita");
    await api
      .post("/api/importacao/regras")
      .send({ texto: "padaria", categoriaId: mercado })
      .expect(201);
    await api
      .post("/api/importacao/regras")
      .send({ texto: "PIX", categoriaId: despesaId })
      .expect(201);
    await api
      .post("/api/importacao/regras")
      .send({ texto: "pix salário", categoriaId: salario })
      .expect(201);

    const transacoes = (await previa()).body as TransacaoExtrato[];
    const por = (memo: string) => transacoes.find((t) => t.descricao === memo)?.categoriaSugerida;
    expect(por("PADARIA")).toBe(mercado);
    expect(por("CONTA DE LUZ")).toBeNull();
    // "pix salario" (receita) vence "pix" (despesa), que nem serviria para uma entrada.
    expect(por("PIX SALARIO")).toBe(salario);
  });

  it("o mesmo texto troca a categoria; dá para excluir; categoria de outra pessoa não vale", async () => {
    await api.post("/api/importacao/regras").send({ texto: "Luz", categoriaId: despesaId });
    const outra = await categoria("Casa da regra", "despesa");
    await api.post("/api/importacao/regras").send({ texto: "luz", categoriaId: outra });
    const regras = (await api.get("/api/importacao/regras")).body;
    expect(regras).toEqual([{ id: expect.any(String), texto: "luz", categoriaId: outra }]);

    expect((await api.delete(`/api/importacao/regras/${regras[0].id}`)).status).toBe(204);
    const alheia = await api
      .post("/api/importacao/regras")
      .send({ texto: "agua", categoriaId: randomUUID() });
    expect(alheia.status).toBe(422);
  });
});
