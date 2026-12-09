import type { Express } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let app: Express;
let api: Awaited<ReturnType<typeof entrar>>;

beforeEach(async () => {
  app = criarApp();
  api = await entrar(app);
});

const criar = (dados: object) => api.post("/api/instituicoes").send(dados);

describe("instituições", () => {
  it("exige sessão", async () => {
    expect((await request(app).get("/api/instituicoes")).status).toBe(401);
  });

  it("cria, lista em ordem alfabética, edita e exclui", async () => {
    const nubank = await criar({ nome: "  Nubank ", ativa: true });
    expect(nubank.status).toBe(201);
    expect(nubank.body).toEqual({
      id: expect.any(String),
      nome: "Nubank",
      ispb: null,
      ativa: true,
    });
    await criar({ nome: "Itaú", ativa: true });

    const lista = await api.get("/api/instituicoes");
    expect(lista.body.map((i: { nome: string }) => i.nome)).toEqual(["Itaú", "Nubank"]);

    const editada = await api
      .put(`/api/instituicoes/${nubank.body.id}`)
      .send({ nome: "Nu Pagamentos", ativa: false });
    expect(editada.body).toEqual({
      id: nubank.body.id,
      nome: "Nu Pagamentos",
      ispb: null,
      ativa: false,
    });

    expect((await api.delete(`/api/instituicoes/${nubank.body.id}`)).status).toBe(204);
    expect((await api.get("/api/instituicoes")).body).toHaveLength(1);
  });

  it("recusa nome repetido, sem diferenciar maiúsculas", async () => {
    const original = await criar({ nome: "Nubank", ativa: true });
    const outra = await criar({ nome: "Inter", ativa: true });

    const repetida = await criar({ nome: "NUBANK", ativa: true });
    expect(repetida.status).toBe(409);
    expect(repetida.body.mensagem).toBe("Já existe uma instituição com este nome.");

    const renomeada = await api
      .put(`/api/instituicoes/${outra.body.id}`)
      .send({ nome: "nubank", ativa: true });
    expect(renomeada.status).toBe(409);

    // Editar a própria instituição mantendo o nome é permitido.
    const mesma = await api
      .put(`/api/instituicoes/${original.body.id}`)
      .send({ nome: "NuBank", ativa: true });
    expect(mesma.status).toBe(200);
  });

  it("guarda o código ISPB do banco escolhido da lista oficial", async () => {
    const res = await criar({ nome: "Nubank", ispb: "18236120", ativa: true });
    expect(res.status).toBe(201);
    expect(res.body.ispb).toBe("18236120");

    expect((await criar({ nome: "Outro", ispb: "123", ativa: true })).status).toBe(400);
  });

  it("valida os dados e recusa campos desconhecidos", async () => {
    const res = await criar({ nome: " ", ativa: true, extra: 1 });
    expect(res.status).toBe(400);
    expect(res.body.erros.map((e: { campo: string }) => e.campo)).toEqual(
      expect.arrayContaining(["nome", ""]),
    );
  });

  it("responde 404 para ID inexistente ou inválido", async () => {
    const inexistente = "0190f3c4-0000-7000-8000-000000000000";
    const dados = { nome: "X", ativa: true };
    expect((await api.put(`/api/instituicoes/${inexistente}`).send(dados)).status).toBe(404);
    expect((await api.delete(`/api/instituicoes/${inexistente}`)).status).toBe(404);
    expect((await api.delete("/api/instituicoes/abc")).status).toBe(404);
  });
});
