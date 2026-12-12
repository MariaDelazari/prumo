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

const omega = (dados: object = {}) => ({
  tipo: "juridica",
  nome: "Omega Sistemas",
  documento: "11.222.333/0001-81",
  relacionamentos: ["fornecedor"],
  telefone: "(51) 3333-4444",
  email: "contato@omega.com.br",
  observacao: null,
  ativa: true,
  ...dados,
});

const criar = (dados: object = {}) => api.post("/api/pessoas").send(omega(dados));

describe("pessoas", () => {
  it("exige sessão", async () => {
    expect((await request(app).get("/api/pessoas")).status).toBe(401);
  });

  it("cria com documento e telefone só em números, edita e exclui", async () => {
    const { status, body } = await criar();
    expect(status).toBe(201);
    expect(body).toMatchObject({ documento: "11222333000181", telefone: "5133334444" });

    const editada = await api
      .put(`/api/pessoas/${body.id}`)
      .send(omega({ relacionamentos: ["fornecedor", "credor"], ativa: false }));
    expect(editada.body).toMatchObject({ relacionamentos: ["fornecedor", "credor"], ativa: false });

    expect((await api.delete(`/api/pessoas/${body.id}`)).status).toBe(204);
    expect((await api.get("/api/pessoas")).body).toEqual([]);
  });

  it("não repete CPF/CNPJ, mas aceita nomes iguais sem documento", async () => {
    await criar();
    const repetida = await criar({ nome: "Outra razão social" });
    expect(repetida.status).toBe(409);
    expect(repetida.body.mensagem).toBe("Já existe uma pessoa com este CNPJ.");

    const joao = { tipo: "fisica", nome: "João", documento: null, relacionamentos: ["devedor"] };
    expect((await criar(joao)).status).toBe(201);
    expect((await criar(joao)).status).toBe(201);
  });

  it("valida documento, relacionamentos e contatos", async () => {
    const cpfRuim = await criar({ tipo: "fisica", documento: "123.456.789-00" });
    expect(cpfRuim.status).toBe(400);
    expect(cpfRuim.body.erros[0].campo).toBe("documento");

    expect((await criar({ relacionamentos: [] })).status).toBe(201);
    expect((await criar({ relacionamentos: ["inimigo"] })).status).toBe(400);
    expect((await criar({ email: "sem-arroba" })).status).toBe(400);
  });
});

describe("chave PIX da pessoa", () => {
  it("guarda a chave válida e recusa formato errado", async () => {
    const certa = await criar({ pix: { tipoChave: "email", chave: "financeiro@omega.com.br" } });
    expect(certa.status).toBe(201);
    expect(certa.body.pix).toEqual({ tipoChave: "email", chave: "financeiro@omega.com.br" });

    const errada = await criar({
      nome: "Outra",
      documento: null,
      pix: { tipoChave: "cpf", chave: "123" },
    });
    expect(errada.status).toBe(400);

    // Sem chave, não guarda nada.
    const vazia = await criar({
      nome: "Sem PIX",
      documento: null,
      pix: { tipoChave: "cpf", chave: null },
    });
    expect(vazia.body.pix).toBeNull();
  });
});
