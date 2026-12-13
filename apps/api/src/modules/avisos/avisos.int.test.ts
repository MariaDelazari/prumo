import { randomUUID } from "node:crypto";
import { hojeNoBrasil } from "@prumo/shared";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
// O "hoje" do sistema é o dia no Brasil, não o do fuso da máquina (o CI roda em UTC).
const hoje = hojeNoBrasil();
const diasDaqui = (n: number) =>
  new Date(Date.parse(hoje) + n * 86_400_000).toISOString().slice(0, 10);

beforeEach(async () => {
  api = await entrar(criarApp());
});

describe("avisos", () => {
  it("mostra vencidas, as que vencem logo e orçamento estourado", async () => {
    const categoriaId = (
      await api.post("/api/categorias").send({
        nome: "Mercado",
        tipo: "despesa",
        paiId: null,
        icone: "outros",
        cor: "azul",
        ativa: true,
      })
    ).body.id;
    const lancar = (descricao: string, vencimento: string, valor: number) =>
      api
        .post("/api/lancamentos")
        .set("Idempotency-Key", randomUUID())
        .send({
          natureza: "despesa",
          descricao,
          data: vencimento,
          categoriaId,
          pessoaId: null,
          classificacao: "variavel",
          observacao: null,
          parcelas: [{ vencimento, valor }],
          pagamento: null,
        });
    await lancar("Antiga", diasDaqui(-10), 5000);
    await lancar("Luz", diasDaqui(1), 12000);
    await lancar("Longe", diasDaqui(20), 1000);
    await api
      .put(`/api/orcamentos/${hoje.slice(0, 7)}`)
      .send({ itens: [{ categoriaId, limite: 1000 }] });

    const { body } = await api.get("/api/avisos");
    const titulos = body.map((a: { titulo: string }) => a.titulo);
    expect(titulos.some((t: string) => t.includes("conta vencida"))).toBe(true);
    expect(titulos.some((t: string) => t.startsWith("Luz vence"))).toBe(true);
    expect(titulos.some((t: string) => t.startsWith("Longe"))).toBe(false);
    // Orçamento só conta o mês atual; a "Luz" de amanhã pode cair no mês seguinte.
    if (body.some((a: { id: string }) => a.id.startsWith("orcamento-"))) {
      expect(titulos.some((t: string) => t.startsWith("Mercado passou"))).toBe(true);
    }
  });

  it("sem nada pendente, nenhum aviso", async () => {
    expect((await api.get("/api/avisos")).body).toEqual([]);
  });

  it("avisa quando o dinheiro da carteira fica negativo", async () => {
    const conta = await api.post("/api/contas").send({
      nome: "Carteira",
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial: 1000,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
    });
    await api.post("/api/ajustes").set("Idempotency-Key", randomUUID()).send({
      contaId: conta.body.id,
      data: "2026-12-05",
      saldoReal: -500,
      justificativa: "Teste do aviso",
    });
    const { body } = await api.get("/api/avisos");
    expect(body.map((a: { titulo: string }) => a.titulo)).toContain("Carteira está negativa");
  });

  it("avisa quando as contas do mês passam do saldo", async () => {
    await api.post("/api/contas").send({
      nome: "Carteira",
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial: 1000,
      dataSaldoInicial: diasDaqui(-30),
      ativa: true,
    });
    const categoriaId = (
      await api.post("/api/categorias").send({
        nome: "Aluguel",
        tipo: "despesa",
        paiId: null,
        icone: "casa",
        cor: "azul",
        ativa: true,
      })
    ).body.id;
    // Vence hoje: entra no mês qualquer que seja o dia.
    await api
      .post("/api/lancamentos")
      .set("Idempotency-Key", randomUUID())
      .send({
        natureza: "despesa",
        descricao: "Aluguel",
        data: hoje,
        categoriaId,
        pessoaId: null,
        classificacao: "fixa",
        observacao: "",
        parcelas: [{ vencimento: hoje, valor: 5000 }],
        pagamento: null,
      })
      .expect(201);
    const { body } = await api.get("/api/avisos");
    const aviso = body.find((a: { id: string }) => a.id.startsWith("mes-negativo-"));
    expect(aviso).toMatchObject({ gravidade: "alerta" });
    expect(aviso.detalhe).toContain("40,00");
  });

  it("comemora a meta alcançada", async () => {
    const meta = await api
      .post("/api/metas")
      .send({ nome: "Bicicleta", valorAlvo: 1000, prazo: null, ativa: true });
    await api
      .post(`/api/metas/${meta.body.id}/movimentos`)
      .send({ tipo: "aporte", valor: 1000, data: hoje, observacao: null })
      .expect(201);
    const { body } = await api.get("/api/avisos");
    expect(body).toContainEqual(
      expect.objectContaining({ id: `meta-alcancada-${meta.body.id}`, gravidade: "info" }),
    );
  });
});

describe("aviso de segurança", () => {
  it("muitas tentativas erradas de entrar avisam quem vê os Logs", async () => {
    const semAviso = (await api.get("/api/avisos")).body as { id: string }[];
    expect(semAviso.some((a) => a.id.startsWith("login-suspeito"))).toBe(false);

    const app = criarApp();
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post("/api/auth/login")
        .send({ email: "maria@exemplo.com", senha: "Errada-mas-forte-123" })
        .expect((r) => expect([401, 429]).toContain(r.status));
    }
    const avisos = (await api.get("/api/avisos")).body as { id: string; titulo: string }[];
    const aviso = avisos.find((a) => a.id.startsWith("login-suspeito"));
    expect(aviso?.titulo).toMatch(/^5 tentativas erradas/);
  });
});
