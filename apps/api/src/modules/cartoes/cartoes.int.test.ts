import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
let contaId: string;
let categoriaId: string;
let cartaoId: string;

beforeEach(async () => {
  api = await entrar(criarApp());
  contaId = (
    await api.post("/api/contas").send({
      nome: "Carteira",
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial: 500000,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
    })
  ).body.id;
  categoriaId = (
    await api.post("/api/categorias").send({
      nome: "Compras",
      tipo: "despesa",
      paiId: null,
      icone: "outros",
      cor: "azul",
      ativa: true,
    })
  ).body.id;
  // O cartão é uma forma de pagamento do tipo crédito; a conta é a que paga a fatura.
  const cartao = await api.post("/api/formas-pagamento").send({
    nome: "Nubank",
    tipo: "credito",
    uso: "pagamentos",
    contaId,
    detalhes: { final: "1234", limite: 300000, diaFechamento: 3, diaVencimento: 10 },
    observacao: null,
    ativa: true,
  });
  cartaoId = cartao.body.id;
});

const enviar = (caminho: string, corpo: object) =>
  api.post(caminho).set("Idempotency-Key", randomUUID()).send(corpo);

const comprar = (valores: number[], dados: object = {}) =>
  enviar("/api/lancamentos", {
    natureza: "despesa",
    descricao: "Fone",
    // No futuro: nenhuma fatura vencida, então nada passa para a seguinte.
    data: "2099-12-20",
    categoriaId,
    pessoaId: null,
    classificacao: "variavel",
    observacao: null,
    parcelas: valores.map((valor) => ({ vencimento: "2099-12-20", valor })),
    pagamento: null,
    cartaoId,
    ...dados,
  });

const faturas = async () => (await api.get(`/api/faturas?cartaoId=${cartaoId}`)).body;
const saldo = async () => (await api.get("/api/contas")).body[0].saldoAtual;
const pagar = (faturaId: string, valor: number) =>
  enviar(`/api/faturas/${faturaId}/pagamentos`, { contaId, data: "2026-12-15", valor });

describe("cartões e faturas", () => {
  it("cadastra com o limite todo disponível", async () => {
    const [cartao] = (await api.get("/api/cartoes")).body;
    expect(cartao).toMatchObject({
      final: "1234",
      limite: 300000,
      emAberto: 0,
      disponivel: 300000,
    });
  });

  it("compra parcelada cai nas faturas seguintes, sem mexer na conta", async () => {
    const res = await comprar([10000, 10000, 10000]);
    expect(res.status).toBe(201);
    expect(res.body.parcelas.map((p: { vencimento: string }) => p.vencimento)).toEqual([
      "2100-01-10",
      "2100-02-10",
      "2100-03-10",
    ]);
    const lista = await faturas();
    expect(
      lista.map((f: { competencia: string; total: number }) => [f.competencia, f.total]),
    ).toEqual([
      ["2100-01-01", 10000],
      ["2100-02-01", 10000],
      ["2100-03-01", 10000],
    ]);
    expect(await saldo()).toBe(500000);
    expect((await api.get("/api/cartoes")).body[0]).toMatchObject({
      emAberto: 30000,
      disponivel: 270000,
    });
  });

  it("parcela do cartão não se paga sozinha", async () => {
    const { body } = await comprar([10000]);
    const res = await enviar(`/api/lancamentos/parcelas/${body.parcelas[0].id}/baixas`, {
      contaId,
      formaPagamentoId: null,
      data: "2026-12-15",
      valor: 10000,
    });
    expect(res.status).toBe(422);
  });

  it("pagamento parcial: antes de vencer, o resto continua na própria fatura", async () => {
    await comprar([10000, 10000]);
    const [primeira, segunda] = await faturas();
    const pago = await pagar(primeira.id, 4000);
    expect(pago.status).toBe(201);
    expect(pago.body).toMatchObject({ total: 10000, pago: 4000, transferido: 0 });
    expect(await saldo()).toBe(496000);
    expect((await faturas())[1]).toMatchObject({ saldoAnterior: 0, total: segunda.total });
    expect((await pagar(primeira.id, 6001)).status).toBe(422);
  });

  it("quando a fatura seguinte fecha, o que faltou passa para ela (sem contar duas vezes)", async () => {
    // Compras de setembro de 2026: as faturas de outubro e novembro já fecharam e venceram.
    await comprar([10000, 10000], { data: "2026-09-20" });
    const [outubro, novembro] = await faturas();
    expect(outubro).toMatchObject({ total: 10000, pago: 0, transferido: 10000 });
    expect(novembro).toMatchObject({ compras: 10000, saldoAnterior: 10000, total: 20000 });
    // Na de outubro não falta mais nada: o resto está sendo cobrado na de novembro.
    expect((await pagar(outubro.id, 1000)).status).toBe(422);
    expect((await pagar(novembro.id, 4000)).status).toBe(201);
    expect((await api.get("/api/cartoes")).body[0].emAberto).toBe(16000);
  });

  it("estornar o pagamento devolve o dinheiro e reabre a fatura", async () => {
    await comprar([10000]);
    const [janeiro] = await faturas();
    const { body } = await pagar(janeiro.id, 10000);
    const estorno = await enviar(`/api/faturas/pagamentos/${body.pagamentos[0].id}/estornar`, {
      motivo: "Paguei da conta errada",
    });
    expect(estorno.status).toBe(200);
    expect(estorno.body.pago).toBe(0);
    expect(await saldo()).toBe(500000);
  });

  it("cancelar compra só se a fatura dela não tiver pagamento", async () => {
    const { body } = await comprar([10000]);
    const [janeiro] = await faturas();
    await pagar(janeiro.id, 1000);
    const cancelar = (versao: number) =>
      enviar(`/api/lancamentos/${body.id}/cancelar`, { motivo: "Devolvi o fone", versao });
    expect((await cancelar(1)).status).toBe(422);

    const { body: detalhe } = await api.get(`/api/faturas/${janeiro.id}`);
    await enviar(`/api/faturas/pagamentos/${detalhe.pagamentos[0].id}/estornar`, {
      motivo: "Desfazer",
    });
    expect((await cancelar(1)).status).toBe(200);
    expect((await faturas())[0].total).toBe(0);
  });

  it("no cartão só despesa e sem 'já pago'", async () => {
    expect((await comprar([1000], { natureza: "receita" })).status).toBe(400);
    expect(
      (
        await comprar([1000], {
          pagamento: { contaId, formaPagamentoId: null, data: "2026-12-20" },
        })
      ).status,
    ).toBe(400);
  });

  it("dois pagamentos ao mesmo tempo não passam do total", async () => {
    await comprar([10000]);
    const [janeiro] = await faturas();
    const respostas = await Promise.all([pagar(janeiro.id, 7000), pagar(janeiro.id, 7000)]);
    expect(respostas.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await saldo()).toBe(493000);
  });

  it("detalhe mostra as compras da fatura", async () => {
    await comprar([10000, 10000]);
    const [janeiro] = await faturas();
    const { body } = await api.get(`/api/faturas/${janeiro.id}`);
    expect(body.itens).toEqual([
      expect.objectContaining({ descricao: "Fone", numero: 1, totalParcelas: 2, valor: 10000 }),
    ]);
  });
});
