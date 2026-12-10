import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
let contaId: string;
let pessoaId: string;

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
  pessoaId = (
    await api.post("/api/pessoas").send({
      tipo: "fisica",
      nome: "João",
      documento: null,
      relacionamentos: ["devedor"],
      telefone: null,
      email: null,
      observacao: null,
      ativa: true,
    })
  ).body.id;
});

const enviar = (caminho: string, corpo: object) =>
  api.post(caminho).set("Idempotency-Key", randomUUID()).send(corpo);

const emprestimo = (dados: object = {}) =>
  enviar("/api/lancamentos", {
    natureza: "emprestimo_concedido",
    descricao: "Empréstimo para o João",
    data: "2026-12-05",
    categoriaId: null,
    pessoaId,
    classificacao: null,
    observacao: null,
    valorEmprestado: 100000,
    parcelas: [
      { vencimento: "2027-01-05", valor: 55000 },
      { vencimento: "2027-02-05", valor: 55000 },
    ],
    pagamento: { contaId, formaPagamentoId: null, data: "2026-12-05" },
    ...dados,
  });

const saldo = async () => (await api.get("/api/contas")).body[0].saldoAtual;

const receber = (parcelaId: string, valor: number) =>
  enviar(`/api/lancamentos/parcelas/${parcelaId}/baixas`, {
    contaId,
    formaPagamentoId: null,
    data: "2027-01-05",
    valor,
  });

describe("empréstimos", () => {
  it("emprestei: o dinheiro sai e as parcelas ficam a receber, com a parte de juros", async () => {
    const res = await emprestimo();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      valorEmprestado: 100000,
      valorTotal: 110000,
      desembolso: { contaId, valor: 100000, anuladaEm: null },
    });
    expect(await saldo()).toBe(400000);

    const parcelas = (await api.get("/api/lancamentos/parcelas")).body;
    expect(parcelas.map((p: { juros: number }) => p.juros)).toEqual([5000, 5000]);

    expect((await receber(res.body.parcelas[0].id, 55000)).status).toBe(201);
    expect(await saldo()).toBe(455000);
  });

  it("peguei emprestado: o dinheiro entra e pagar a parcela tira da conta", async () => {
    const { body } = await emprestimo({
      natureza: "emprestimo_tomado",
      parcelas: [{ vencimento: "2027-01-05", valor: 100000 }],
    });
    expect(await saldo()).toBe(600000);
    await receber(body.parcelas[0].id, 100000);
    expect(await saldo()).toBe(500000);
  });

  it("exige pessoa e conta, não aceita categoria e nem devolver menos do que emprestou", async () => {
    expect((await emprestimo({ pessoaId: null })).status).toBe(400);
    expect((await emprestimo({ pagamento: null })).status).toBe(400);
    expect((await emprestimo({ valorEmprestado: 120000 })).status).toBe(400);
    expect((await emprestimo({ classificacao: "fixa" })).status).toBe(422);
  });

  it("cancelar desfaz o dinheiro que saiu", async () => {
    const { body } = await emprestimo();
    const cancelado = await enviar(`/api/lancamentos/${body.id}/cancelar`, {
      motivo: "Desisti",
      versao: 1,
    });
    expect(cancelado.status).toBe(200);
    expect(cancelado.body.desembolso.anuladaEm).not.toBeNull();
    expect(await saldo()).toBe(500000);
  });

  it("editar não deixa o total ficar abaixo do emprestado", async () => {
    const { body } = await emprestimo();
    const res = await api.put(`/api/lancamentos/${body.id}`).send({
      descricao: body.descricao,
      data: body.data,
      categoriaId: null,
      pessoaId,
      classificacao: null,
      observacao: null,
      parcelas: body.parcelas.map((p: { id: string; vencimento: string }) => ({
        id: p.id,
        vencimento: p.vencimento,
        valor: 40000,
      })),
      versao: 1,
    });
    expect(res.status).toBe(422);
  });

  it("despesa continua exigindo categoria", async () => {
    const res = await enviar("/api/lancamentos", {
      natureza: "despesa",
      descricao: "Mercado",
      data: "2026-12-05",
      categoriaId: null,
      pessoaId: null,
      classificacao: "variavel",
      observacao: null,
      parcelas: [{ vencimento: "2026-12-05", valor: 1000 }],
      pagamento: null,
    });
    expect(res.status).toBe(400);
  });
});
