import type { Express } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let app: Express;
let api: Awaited<ReturnType<typeof entrar>>;
let contaId: string;

beforeEach(async () => {
  app = criarApp();
  api = await entrar(app);
  const conta = await api.post("/api/contas").send({
    nome: "Carteira",
    tipo: "carteira",
    instituicaoId: null,
    saldoInicial: 0,
    dataSaldoInicial: "2026-12-01",
    ativa: true,
  });
  contaId = conta.body.id;
});

const pix = () => ({
  nome: "PIX",
  tipo: "pix",
  uso: "ambos",
  contaId,
  detalhes: { tipoChave: "email", chave: "eu@exemplo.com" },
  observacao: null,
  ativa: true,
});

const criar = (dados: object) => api.post("/api/formas-pagamento").send(dados);

describe("formas de pagamento", () => {
  it("exige sessão", async () => {
    expect((await request(app).get("/api/formas-pagamento")).status).toBe(401);
  });

  it("cria, lista, edita e exclui", async () => {
    const { status, body: forma } = await criar(pix());
    expect(status).toBe(201);
    expect(forma).toEqual({ id: expect.any(String), ...pix() });

    const editada = await api
      .put(`/api/formas-pagamento/${forma.id}`)
      .send({ ...pix(), nome: "PIX Nubank", uso: "recebimentos", ativa: false });
    expect(editada.body).toMatchObject({ nome: "PIX Nubank", uso: "recebimentos", ativa: false });
    expect((await api.get("/api/formas-pagamento")).body).toHaveLength(1);

    expect((await api.delete(`/api/formas-pagamento/${forma.id}`)).status).toBe(204);
    expect((await api.get("/api/formas-pagamento")).body).toEqual([]);
  });

  it("recusa nome repetido, sem diferenciar maiúsculas", async () => {
    await criar(pix());
    const res = await criar({ ...pix(), nome: "pix" });
    expect(res.status).toBe(409);
    expect(res.body.mensagem).toBe("Já existe uma forma de pagamento com este nome.");
  });

  it("não vincula forma nova a conta inativa ou inexistente", async () => {
    const inexistente = "0190f3c4-0000-7000-8000-000000000000";
    expect((await criar({ ...pix(), contaId: inexistente })).status).toBe(422);

    await api.put(`/api/contas/${contaId}`).send({
      nome: "Carteira",
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial: 0,
      dataSaldoInicial: "2026-12-01",
      ativa: false,
    });
    expect((await criar(pix())).status).toBe(422);
  });

  it("guarda os dados do boleto e aceita crédito sem conta", async () => {
    const boleto = {
      ...pix(),
      nome: "Boleto Sicredi",
      tipo: "boleto",
      detalhes: {
        agencia: "0100",
        posto: "02",
        codigoBeneficiario: "12345",
        juros: 100,
        multa: 200,
        diasProtesto: 5,
        diasValidade: 30,
        comPix: true,
      },
    };
    const { status, body } = await criar(boleto);
    expect(status).toBe(201);
    expect(body).toEqual({ id: expect.any(String), ...boleto });

    const credito = {
      ...pix(),
      nome: "Crédito",
      tipo: "credito",
      uso: "pagamentos",
      detalhes: { final: null, limite: null, diaFechamento: 3, diaVencimento: 10 },
    };
    expect((await criar(credito)).status).toBe(201);
  });

  it("valida conta e dados conforme o tipo", async () => {
    const semConta = await criar({ ...pix(), contaId: null });
    expect(semConta.status).toBe(400);
    expect(semConta.body.erros[0].campo).toBe("contaId");

    const chaveRuim = await criar({ ...pix(), detalhes: { tipoChave: "cpf", chave: "123" } });
    expect(chaveRuim.status).toBe(400);
  });

  it("impede excluir conta usada por uma forma de pagamento", async () => {
    await criar(pix());
    const res = await api.delete(`/api/contas/${contaId}`);
    expect(res.status).toBe(409);
    expect(res.body.mensagem).toMatch(/em uso/);
  });
});

describe("excluir o que está em uso", () => {
  it("conta usada por uma forma de pagamento não sai: a mensagem pede para desativar", async () => {
    await criar(pix()).expect(201);
    const res = await api.delete(`/api/contas/${contaId}`);
    expect(res.status).toBe(409);
    expect(res.body.mensagem).toMatch(/em uso.*Desative/);
  });
});
