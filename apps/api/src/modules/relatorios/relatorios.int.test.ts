import { randomUUID } from "node:crypto";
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

const lancar = (dados: object) =>
  api
    .post("/api/lancamentos")
    .set("Idempotency-Key", randomUUID())
    .send({
      descricao: "Teste",
      data: "2026-11-01",
      pessoaId: null,
      classificacao: "variavel",
      observacao: null,
      pagamento: null,
      ...dados,
    });

beforeEach(async () => {
  api = await entrar(criarApp());
});

describe("relatórios", () => {
  it("soma receitas e despesas por mês de vencimento e despesas por categoria principal", async () => {
    const casa = await categoria("Casa", "despesa");
    const luz = await categoria("Luz", "despesa", casa);
    const mercado = await categoria("Mercado", "despesa");
    const salario = await categoria("Salário", "receita");

    await lancar({
      natureza: "despesa",
      categoriaId: luz,
      parcelas: [
        { vencimento: "2026-11-10", valor: 10000 },
        { vencimento: "2026-12-10", valor: 10000 },
      ],
    });
    await lancar({
      natureza: "despesa",
      categoriaId: mercado,
      parcelas: [{ vencimento: "2026-11-05", valor: 5000 }],
    });
    await lancar({
      natureza: "receita",
      categoriaId: salario,
      parcelas: [{ vencimento: "2026-11-05", valor: 50000 }],
    });

    // Cancelado não conta em nenhum dos dois relatórios.
    const cancelado = await lancar({
      natureza: "despesa",
      categoriaId: mercado,
      parcelas: [{ vencimento: "2026-11-20", valor: 7000 }],
    });
    await api
      .post(`/api/lancamentos/${cancelado.body.id}/cancelar`)
      .set("Idempotency-Key", randomUUID())
      .send({ motivo: "Lançado em dobro", versao: cancelado.body.versao })
      .expect(200);

    const mensal = await api.get("/api/relatorios/mensal?de=2026-01-01&ate=2026-12-31");
    expect(mensal.body).toEqual([
      { mes: "2026-11", receitas: 50000, despesas: 15000 },
      { mes: "2026-12", receitas: 0, despesas: 10000 },
    ]);

    const categorias = await api.get("/api/relatorios/categorias?de=2026-11-01&ate=2026-11-30");
    expect(categorias.body).toEqual([
      { categoriaId: casa, total: 10000 },
      { categoriaId: mercado, total: 5000 },
    ]);
  });

  it("exige o período", async () => {
    expect((await api.get("/api/relatorios/mensal")).status).toBe(400);
  });
});
