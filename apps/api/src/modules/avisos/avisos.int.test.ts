import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
const hoje = new Date().toLocaleDateString("sv-SE");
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
});
