import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;

beforeEach(async () => {
  api = await entrar(criarApp());
  const contaId = (
    await api.post("/api/contas").send({
      nome: "Carteira",
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial: 0,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
    })
  ).body.id;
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
  await api
    .post("/api/lancamentos")
    .set("Idempotency-Key", randomUUID())
    .send({
      natureza: "despesa",
      descricao: "=1+1",
      data: "2026-12-05",
      categoriaId,
      pessoaId: null,
      classificacao: "variavel",
      observacao: null,
      parcelas: [{ vencimento: "2026-12-05", valor: 12345 }],
      pagamento: { contaId, formaPagamentoId: null, data: "2026-12-05" },
    });
});

const periodo = "de=2026-12-01&ate=2026-12-31";

describe("exportação", () => {
  it("parcelas em CSV para o Excel, sem virar fórmula", async () => {
    const res = await api.get(`/api/exportacao/parcelas.csv?${periodo}`);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.headers["content-disposition"]).toContain("prumo-parcelas");
    expect(res.text.startsWith("﻿")).toBe(true);
    expect(res.text).toContain('"\'=1+1"');
    expect(res.text).toContain('"123,45"');
    expect(res.text).toContain('"Paga"');
  });

  it("extrato com a saída do pagamento", async () => {
    const res = await api.get(`/api/exportacao/extrato.csv?${periodo}`);
    expect(res.text).toContain('"Pagamento/recebimento"');
    expect(res.text).toContain('"Carteira"');
    expect(res.text).toContain('"123,45"');
  });
});
