import type { Express } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let app: Express;
let api: Awaited<ReturnType<typeof entrar>>;
let bancoId: string;

beforeEach(async () => {
  app = criarApp();
  api = await entrar(app);
  const banco = await api.post("/api/instituicoes").send({ nome: "Nubank", ativa: true });
  bancoId = banco.body.id;
});

const corrente = () => ({
  nome: "Nubank corrente",
  tipo: "corrente",
  instituicaoId: bancoId,
  saldoInicial: 123456,
  dataSaldoInicial: "2026-12-01",
  ativa: true,
});

const criar = (dados: object) => api.post("/api/contas").send(dados);

describe("contas", () => {
  it("exige sessão", async () => {
    expect((await request(app).get("/api/contas")).status).toBe(401);
  });

  it("cria e devolve centavos como número e a data sem fuso", async () => {
    const res = await criar(corrente());
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(String), ...corrente(), saldoAtual: 123456 });

    const [lida] = (await api.get("/api/contas")).body;
    expect(lida.saldoInicial).toBe(123456);
    expect(lida.dataSaldoInicial).toBe("2026-12-01");
  });

  it("aceita carteira sem instituição e saldo negativo em conta corrente", async () => {
    const carteira = { ...corrente(), nome: "Carteira", tipo: "carteira", instituicaoId: null };
    expect((await criar(carteira)).status).toBe(201);
    expect((await criar({ ...corrente(), nome: "Itaú", saldoInicial: -5000 })).status).toBe(201);
  });

  it("edita e exclui", async () => {
    const { body: conta } = await criar(corrente());
    const editada = await api
      .put(`/api/contas/${conta.id}`)
      .send({ ...corrente(), nome: "Nubank PF", saldoInicial: 0, ativa: false });
    expect(editada.body).toMatchObject({ nome: "Nubank PF", saldoInicial: 0, ativa: false });

    expect((await api.delete(`/api/contas/${conta.id}`)).status).toBe(204);
    expect((await api.get("/api/contas")).body).toEqual([]);
  });

  it("recusa nome repetido, sem diferenciar maiúsculas", async () => {
    await criar(corrente());
    const res = await criar({ ...corrente(), nome: "NUBANK CORRENTE" });
    expect(res.status).toBe(409);
    expect(res.body.mensagem).toBe("Já existe uma conta com este nome.");
  });

  it("não vincula conta nova a instituição inativa ou inexistente", async () => {
    await api.put(`/api/instituicoes/${bancoId}`).send({ nome: "Nubank", ativa: false });
    expect((await criar(corrente())).status).toBe(422);

    const inexistente = "0190f3c4-0000-7000-8000-000000000000";
    expect((await criar({ ...corrente(), instituicaoId: inexistente })).status).toBe(422);
  });

  it("mantém a conta ao editar, mesmo se a instituição foi desativada depois", async () => {
    const { body: conta } = await criar(corrente());
    await api.put(`/api/instituicoes/${bancoId}`).send({ nome: "Nubank", ativa: false });

    const res = await api.put(`/api/contas/${conta.id}`).send({ ...corrente(), nome: "Antiga" });
    expect(res.status).toBe(200);
  });

  it("impede excluir instituição que tem contas", async () => {
    await criar(corrente());
    const res = await api.delete(`/api/instituicoes/${bancoId}`);
    expect(res.status).toBe(409);
    expect(res.body.mensagem).toMatch(/em uso/);
  });

  it("valida as regras de tipo e de valor", async () => {
    const semBanco = await criar({ ...corrente(), instituicaoId: null });
    expect(semBanco.status).toBe(400);
    expect(semBanco.body.erros[0].campo).toBe("instituicaoId");

    expect((await criar({ ...corrente(), saldoInicial: 10.5 })).status).toBe(400);
    expect((await criar({ ...corrente(), tipo: "cripto" })).status).toBe(400);
  });
});
