import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;

const categoria = async (nome: string, tipo: string, paiId: string | null = null) =>
  (
    await api.post("/api/categorias").send({
      nome,
      tipo,
      paiId,
      icone: paiId ? null : "outros",
      cor: paiId ? null : "azul",
      ativa: true,
    })
  ).body.id as string;

beforeEach(async () => {
  api = await entrar(criarApp());
});

describe("orçamentos", () => {
  it("salva o mês inteiro e substitui na próxima vez", async () => {
    const casa = await categoria("Casa", "despesa");
    const mercado = await categoria("Mercado", "despesa");
    await api.put("/api/orcamentos/2026-12").send({
      itens: [
        { categoriaId: casa, limite: 200000 },
        { categoriaId: mercado, limite: 80000 },
      ],
    });
    await api
      .put("/api/orcamentos/2026-12")
      .send({ itens: [{ categoriaId: casa, limite: 150000 }] });
    expect((await api.get("/api/orcamentos/2026-12")).body).toEqual([
      { categoriaId: casa, limite: 150000 },
    ]);
    expect((await api.get("/api/orcamentos/2027-01")).body).toEqual([]);
    expect((await api.put("/api/orcamentos/2026-12").send({ itens: [] })).status).toBe(200);
  });

  it("só aceita categoria principal de despesa", async () => {
    const casa = await categoria("Casa", "despesa");
    const luz = await categoria("Luz", "despesa", casa);
    const salario = await categoria("Salário", "receita");
    for (const categoriaId of [luz, salario]) {
      const res = await api
        .put("/api/orcamentos/2026-12")
        .send({ itens: [{ categoriaId, limite: 1000 }] });
      expect(res.status).toBe(422);
    }
    expect((await api.get("/api/orcamentos/2026-13")).status).toBe(400);
  });
});
