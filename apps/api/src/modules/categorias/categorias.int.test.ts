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

/** Principal com ícone e cor; com `paiId`, vira subcategoria (sem ícone nem cor). */
function categoria(dados: { paiId?: string | null; [campo: string]: unknown } = {}) {
  const visual = dados.paiId ? { icone: null, cor: null } : { icone: "refeicao", cor: "laranja" };
  return { nome: "Alimentação", tipo: "despesa", paiId: null, ativa: true, ...visual, ...dados };
}

async function criar(dados: Parameters<typeof categoria>[0] = {}) {
  return api.post("/api/categorias").send(categoria(dados));
}

const editar = (id: string, dados: Parameters<typeof categoria>[0]) =>
  api.put(`/api/categorias/${id}`).send(categoria(dados));

describe("categorias", () => {
  it("exige sessão", async () => {
    expect((await request(app).get("/api/categorias")).status).toBe(401);
  });

  it("cria categoria e subcategoria, edita e exclui", async () => {
    const { status, body: mae } = await criar();
    expect(status).toBe(201);
    expect(mae).toEqual({ id: expect.any(String), ...categoria() });

    const { body: filha } = await criar({ nome: "Mercado", paiId: mae.id });
    expect(filha.paiId).toBe(mae.id);

    const editada = await editar(filha.id, { nome: "Supermercado", paiId: mae.id, ativa: false });
    expect(editada.body).toMatchObject({ nome: "Supermercado", ativa: false });

    expect((await api.delete(`/api/categorias/${filha.id}`)).status).toBe(204);
    expect((await api.get("/api/categorias")).body).toHaveLength(1);
  });

  it("repete nome só em lugares diferentes", async () => {
    const { body: alimentacao } = await criar();
    const { body: moradia } = await criar({ nome: "Moradia" });

    expect((await criar({ nome: "Outros", paiId: alimentacao.id })).status).toBe(201);
    expect((await criar({ nome: "Outros", paiId: moradia.id })).status).toBe(201);
    expect((await criar({ nome: "Alimentação", tipo: "receita" })).status).toBe(201);

    const repetida = await criar({ nome: "OUTROS", paiId: alimentacao.id });
    expect(repetida.status).toBe(409);
    expect((await criar({ nome: "alimentação" })).status).toBe(409);
  });

  it("só tem dois níveis e a subcategoria segue o tipo da mãe", async () => {
    const { body: mae } = await criar();
    const { body: filha } = await criar({ nome: "Mercado", paiId: mae.id });

    expect((await criar({ nome: "Feira", paiId: filha.id })).status).toBe(422);
    expect((await criar({ nome: "Salário", tipo: "receita", paiId: mae.id })).status).toBe(422);
  });

  it("protege a árvore ao editar", async () => {
    const { body: mae } = await criar();
    const { body: outra } = await criar({ nome: "Moradia" });
    await criar({ nome: "Mercado", paiId: mae.id });

    expect((await editar(mae.id, { paiId: mae.id })).status).toBe(422);
    expect((await editar(mae.id, { paiId: outra.id })).status).toBe(422);
    expect((await editar(mae.id, { tipo: "receita" })).status).toBe(422);
  });

  it("não cria subcategoria em categoria inativa ou inexistente", async () => {
    const { body: mae } = await criar({ ativa: false });
    expect((await criar({ nome: "Mercado", paiId: mae.id })).status).toBe(422);

    const inexistente = "0190f3c4-0000-7000-8000-000000000000";
    expect((await criar({ nome: "Mercado", paiId: inexistente })).status).toBe(422);
  });

  it("impede excluir categoria que tem subcategorias", async () => {
    const { body: mae } = await criar();
    await criar({ nome: "Mercado", paiId: mae.id });
    const res = await api.delete(`/api/categorias/${mae.id}`);
    expect(res.status).toBe(409);
    expect(res.body.mensagem).toMatch(/em uso/);
  });
});
