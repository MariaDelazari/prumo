import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { dataSource } from "../../database/data-source.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
let contaId: string;
let categoriaId: string;

beforeEach(async () => {
  api = await entrar(criarApp());
  const conta = await api.post("/api/contas").send({
    nome: "Carteira",
    tipo: "carteira",
    instituicaoId: null,
    saldoInicial: 10000,
    dataSaldoInicial: "2026-12-01",
    ativa: true,
  });
  contaId = conta.body.id;
  const categoria = await api.post("/api/categorias").send({
    nome: "Mercado",
    tipo: "despesa",
    paiId: null,
    icone: "refeicao",
    cor: "laranja",
    ativa: true,
  });
  categoriaId = categoria.body.id;
});

const despesa = (dados: object = {}) => ({
  natureza: "despesa",
  descricao: "Compra do mês",
  data: "2026-12-05",
  categoriaId,
  pessoaId: null,
  classificacao: "variavel",
  observacao: "",
  parcelas: [{ vencimento: "2026-12-10", valor: 3000 }],
  pagamento: null,
  ...dados,
});

/** Toda operação que mexe em dinheiro leva uma chave nova (como o formulário faz ao abrir). */
const enviar = (caminho: string, corpo: object, chave: string = randomUUID()) =>
  api.post(caminho).set("Idempotency-Key", chave).send(corpo);

const criar = (dados: object = {}) => enviar("/api/lancamentos", despesa(dados));

const baixar = (parcelaId: string, valor: number, dados: object = {}) =>
  enviar(`/api/lancamentos/parcelas/${parcelaId}/baixas`, {
    contaId,
    formaPagamentoId: null,
    data: "2026-12-10",
    valor,
    ...dados,
  });

const saldo = async () => (await api.get("/api/contas")).body[0].saldoAtual;

describe("lançamentos", () => {
  it("cria parcelado com o total das parcelas, sem pagar", async () => {
    const res = await criar({
      parcelas: [
        { vencimento: "2026-12-10", valor: 3334 },
        { vencimento: "2027-01-10", valor: 3333 },
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ valorTotal: 6667, versao: 1, observacao: null });
    expect(res.body.parcelas.map((p: { situacao: string }) => p.situacao)).toEqual([
      "pendente",
      "pendente",
    ]);
    expect(await saldo()).toBe(10000);
  });

  it('"já pago" quita a 1ª parcela e tira da conta', async () => {
    const res = await criar({ pagamento: { contaId, formaPagamentoId: null, data: "2026-12-05" } });
    expect(res.body.parcelas[0]).toMatchObject({ valorPago: 3000, situacao: "paga" });
    expect(res.body.parcelas[0].baixas).toHaveLength(1);
    expect(await saldo()).toBe(7000);
  });

  it("baixa parcial, recusa pagar mais do que falta e completa", async () => {
    const { body } = await criar();
    const parcelaId = body.parcelas[0].id;

    const parcial = await baixar(parcelaId, 1000);
    expect(parcial.status).toBe(201);
    expect(parcial.body.parcelas[0]).toMatchObject({ valorPago: 1000, situacao: "parcial" });

    const demais = await baixar(parcelaId, 2001);
    expect(demais.status).toBe(422);
    expect(demais.body.mensagem).toContain("R$");

    expect((await baixar(parcelaId, 2000)).body.parcelas[0].situacao).toBe("paga");
    expect((await baixar(parcelaId, 1)).status).toBe(422);
    expect(await saldo()).toBe(7000);
  });

  it("recebimento entra na conta", async () => {
    const salario = await api.post("/api/categorias").send({
      nome: "Salário",
      tipo: "receita",
      paiId: null,
      icone: "salario",
      cor: "verde",
      ativa: true,
    });
    const { body } = await criar({ natureza: "receita", categoriaId: salario.body.id });
    await baixar(body.parcelas[0].id, 3000);
    expect(await saldo()).toBe(13000);
  });

  it("recusa categoria do tipo errado e data antes do saldo inicial", async () => {
    expect((await criar({ natureza: "receita" })).status).toBe(422);
    const { body } = await criar();
    expect((await baixar(body.parcelas[0].id, 100, { data: "2026-11-30" })).status).toBe(422);
  });

  it("estorno devolve o valor e reabre a parcela; não estorna duas vezes", async () => {
    const { body } = await criar();
    const pago = await baixar(body.parcelas[0].id, 3000);
    const baixaId = pago.body.parcelas[0].baixas[0].id;

    const estorno = await enviar(`/api/lancamentos/baixas/${baixaId}/estornar`, {
      motivo: "Paguei errado",
    });
    expect(estorno.status).toBe(200);
    expect(estorno.body.parcelas[0]).toMatchObject({ valorPago: 0, situacao: "pendente" });
    expect(estorno.body.parcelas[0].baixas[0].motivoAnulacao).toBe("Paguei errado");
    expect(await saldo()).toBe(10000);

    const deNovo = await enviar(`/api/lancamentos/baixas/${baixaId}/estornar`, {
      motivo: "Outra vez",
    });
    expect(deNovo.status).toBe(422);
  });

  it("cancelar exige motivo e nenhum pagamento ativo", async () => {
    const { body } = await criar();
    await baixar(body.parcelas[0].id, 500);

    const cancelar = (versao: number) =>
      enviar(`/api/lancamentos/${body.id}/cancelar`, { motivo: "Duplicado", versao });
    expect((await cancelar(2)).status).toBe(422);

    const { body: atual } = await api.get(`/api/lancamentos/${body.id}`);
    const baixaId = atual.parcelas[0].baixas[0].id;
    await enviar(`/api/lancamentos/baixas/${baixaId}/estornar`, { motivo: "Desfazer" });

    const cancelado = await cancelar(3);
    expect(cancelado.status).toBe(200);
    expect(cancelado.body).toMatchObject({ motivoCancelamento: "Duplicado" });
    expect(cancelado.body.parcelas[0].situacao).toBe("cancelada");
    expect((await baixar(body.parcelas[0].id, 100)).status).toBe(422);
  });

  it("edição com versão antiga é recusada", async () => {
    const { body } = await criar();
    const edicao = (versao: number) =>
      api.put(`/api/lancamentos/${body.id}`).send({
        descricao: "Mercado grande",
        data: body.data,
        categoriaId,
        pessoaId: null,
        classificacao: "variavel",
        observacao: null,
        parcelas: [{ id: body.parcelas[0].id, vencimento: "2026-12-15", valor: 4000 }],
        versao,
      });

    const salva = await edicao(1);
    expect(salva.status).toBe(200);
    expect(salva.body).toMatchObject({ descricao: "Mercado grande", valorTotal: 4000, versao: 2 });
    expect((await edicao(1)).status).toBe(409);
  });

  it("não deixa a parcela ficar menor que o já pago", async () => {
    const { body } = await criar();
    await baixar(body.parcelas[0].id, 2000);
    const res = await api.put(`/api/lancamentos/${body.id}`).send({
      descricao: body.descricao,
      data: body.data,
      categoriaId,
      pessoaId: null,
      classificacao: "variavel",
      observacao: null,
      parcelas: [{ id: body.parcelas[0].id, vencimento: "2026-12-10", valor: 1500 }],
      versao: 2,
    });
    expect(res.status).toBe(422);
  });

  it("repetir a mesma chave não duplica; a mesma chave com outro corpo é recusada", async () => {
    const chave = randomUUID();
    const primeira = await enviar("/api/lancamentos", despesa(), chave);
    const repetida = await enviar("/api/lancamentos", despesa(), chave);
    expect(repetida.status).toBe(201);
    expect(repetida.body.id).toBe(primeira.body.id);

    const outra = await enviar("/api/lancamentos", despesa({ descricao: "Outra" }), chave);
    expect(outra.status).toBe(422);

    const semChave = await api.post("/api/lancamentos").send(despesa());
    expect(semChave.status).toBe(400);

    const { body } = await api.get("/api/lancamentos/parcelas");
    expect(body).toHaveLength(1);
  });

  it("pagamentos ao mesmo tempo não passam do valor da parcela", async () => {
    const { body } = await criar();
    const parcelaId = body.parcelas[0].id;
    const respostas = await Promise.all([1, 2, 3].map(() => baixar(parcelaId, 2000)));
    expect(respostas.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await saldo()).toBe(8000);
  });

  it("lista parcelas por período e só as pendentes", async () => {
    await criar({
      parcelas: [
        { vencimento: "2026-12-10", valor: 1000 },
        { vencimento: "2027-01-10", valor: 1000 },
      ],
      pagamento: { contaId, formaPagamentoId: null, data: "2026-12-10" },
    });
    const dezembro = await api.get("/api/lancamentos/parcelas?de=2026-12-01&ate=2026-12-31");
    expect(dezembro.body).toHaveLength(1);
    expect(dezembro.body[0]).toMatchObject({ numero: 1, totalParcelas: 2, situacao: "paga" });

    const pendentes = await api.get("/api/lancamentos/parcelas?pendentes=true");
    expect(pendentes.body.map((p: { numero: number }) => p.numero)).toEqual([2]);
    // A parcela 2 não foi paga, mas o lançamento já tem pagamento (na 1): não dá para cancelar.
    expect(pendentes.body[0].lancamentoComPagamento).toBe(true);

    await criar({
      descricao: "Sem pagamento",
      parcelas: [{ vencimento: "2027-02-10", valor: 500 }],
    });
    const todas = (await api.get("/api/lancamentos/parcelas")).body as {
      descricao: string;
      lancamentoComPagamento: boolean;
    }[];
    expect(todas.find((p) => p.descricao === "Sem pagamento")?.lancamentoComPagamento).toBe(false);
  });

  it("período com parcelas demais é recusado com aviso, nunca cortado em silêncio", async () => {
    const { body } = await criar({ parcelas: [{ vencimento: "2020-01-10", valor: 100 }] });
    // 10.000 parcelas a mais no mesmo lançamento (direto no banco: pela API levaria minutos).
    await dataSource.query(
      "INSERT INTO parcelas (lancamento_id, usuario_id, numero, valor, vencimento) " +
        "SELECT l.id, l.usuario_id, n + 1, 100, DATE '2020-01-10' + n " +
        "FROM lancamentos l, generate_series(1, 10000) n WHERE l.id = $1",
      [body.id],
    );
    const res = await api.get("/api/lancamentos/parcelas?de=2020-01-01&ate=2049-12-31");
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toMatch(/período menor/);
    // Um período normal continua funcionando.
    const janeiro = await api.get("/api/lancamentos/parcelas?de=2020-01-01&ate=2020-01-31");
    expect(janeiro.status).toBe(200);
    expect(janeiro.body).toHaveLength(22);
  });
});
