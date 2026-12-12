import type { DetalheLog, ItemLog, PaginaLogs } from "@prumo/shared";
import type { Express } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let app: Express;
let maria: Awaited<ReturnType<typeof entrar>>;

beforeEach(async () => {
  app = criarApp();
  maria = await entrar(app);
});

const logs = async (filtro = "") => (await maria.get(`/api/logs${filtro}`)).body as PaginaLogs;
const detalhe = async (item: ItemLog) =>
  (await maria.get(`/api/logs/${item.id}`)).body as DetalheLog;

const novaConta = (nome: string) =>
  maria.post("/api/contas").send({
    nome,
    tipo: "carteira",
    instituicaoId: null,
    saldoInicial: 10000,
    dataSaldoInicial: "2026-12-01",
    ativa: true,
  });

describe("logs", () => {
  it("cadastros entram nos logs; editar mostra só o que mudou, com o antes e o depois", async () => {
    const conta = await novaConta("Carteira");
    const { id: _id, saldoAtual: _saldo, ...dados } = conta.body;
    await maria
      .put(`/api/contas/${conta.body.id}`)
      .send({ ...dados, nome: "Carteira da Maria" })
      .expect(200);
    await maria.delete(`/api/contas/${conta.body.id}`).expect(204);

    const { itens, total } = await logs("?entidade=conta");
    expect(total).toBe(3);
    expect(itens.map((i) => i.acao)).toEqual(["excluir", "editar", "criar"]);
    expect(itens[0]).toMatchObject({
      quem: { nome: expect.any(String) },
      resumo: "Carteira da Maria",
    });

    const edicao = await detalhe(itens[1]!);
    expect(edicao.mudancas).toEqual([
      { campo: "nome", antes: "Carteira", depois: "Carteira da Maria" },
    ]);
    expect(edicao).toMatchObject({ email: "maria@exemplo.com", link: expect.any(String) });
    // Ao criar, aparece tudo o que foi gravado, sem o dono e as datas internas.
    const criacao = await detalhe(itens[2]!);
    expect(criacao.mudancas.map((m) => m.campo)).toContain("saldoInicial");
    expect(criacao.mudancas.map((m) => m.campo)).not.toContain("usuarioId");
  });

  it("o detalhe traz o nome de cada id citado", async () => {
    const banco = await maria.post("/api/instituicoes").send({ nome: "Nubank", ativa: true });
    await maria.post("/api/contas").send({
      nome: "Nubank conta",
      tipo: "corrente",
      instituicaoId: banco.body.id,
      saldoInicial: 0,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
    });
    const [criacao] = (await logs("?entidade=conta")).itens;
    expect((await detalhe(criacao!)).nomes).toEqual({ [banco.body.id]: "Nubank" });
  });

  it("filtra por ação, busca e período; entradas e senhas erradas também ficam", async () => {
    await novaConta("Poupança");
    await request(app)
      .post("/api/auth/login")
      .send({ email: "maria@exemplo.com", senha: "senha-errada-123" })
      .expect(401);

    expect((await logs("?acao=entrar")).total).toBe(1);
    expect((await logs("?acao=falha_login")).itens[0]).toMatchObject({ entidade: "sessao" });
    expect((await logs("?busca=poup")).total).toBe(1);
    expect((await logs("?busca=50%25")).total).toBe(0);
    expect((await logs("?de=2000-01-01&ate=2000-01-31")).total).toBe(0);
    const { usuarios } = await logs();
    expect(usuarios).toHaveLength(1);
  });

  it("só quem tem a permissão de logs abre a tela", async () => {
    const grupo = await maria
      .post("/api/usuarios/grupos")
      .send({ nome: "Família", permissoes: ["contas.ver"] });
    await maria
      .post("/api/usuarios")
      .send({
        nome: "Bia",
        email: "bia@exemplo.com",
        senha: "Cachoeira-Verde-Estrela",
        grupoId: grupo.body.id,
        ativo: true,
      })
      .expect(201);
    const bia = request.agent(app);
    await bia
      .post("/api/auth/login")
      .send({ email: "bia@exemplo.com", senha: "Cachoeira-Verde-Estrela" })
      .expect(200);
    expect((await bia.get("/api/logs")).status).toBe(403);
    expect((await maria.get("/api/logs/00000000-0000-7000-8000-000000000000")).status).toBe(404);
  });
});
