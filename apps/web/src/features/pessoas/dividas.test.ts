import type { ParcelaLista } from "@prumo/shared";
import { describe, expect, it } from "vitest";
import { dividasPorPessoa } from "./dividas.ts";

const parcela = (dados: Partial<ParcelaLista>) =>
  ({
    id: crypto.randomUUID(),
    pessoaId: "ana",
    natureza: "despesa",
    valor: 1000,
    valorPago: 0,
    situacao: "pendente",
    vencimento: "2026-12-10",
    ...dados,
  }) as ParcelaLista;

describe("dividasPorPessoa", () => {
  it("soma o que falta de cada lado, por pessoa, a maior dívida primeiro", () => {
    const dividas = dividasPorPessoa([
      parcela({ natureza: "receita", valor: 5000, valorPago: 2000, vencimento: "2027-01-10" }),
      parcela({ natureza: "emprestimo_concedido", valor: 1000, vencimento: "2026-12-05" }),
      parcela({ natureza: "despesa", valor: 700 }),
      parcela({ pessoaId: "bia", natureza: "despesa", valor: 300 }),
    ]);
    expect(dividas.map((d) => [d.pessoaId, d.meDeve, d.devo])).toEqual([
      ["ana", 4000, 700],
      ["bia", 0, 300],
    ]);
    expect(dividas[0]?.parcelas.map((p) => p.vencimento)).toEqual([
      "2026-12-05",
      "2026-12-10",
      "2027-01-10",
    ]);
  });

  it("ignora o que está pago, cancelado ou sem pessoa", () => {
    expect(
      dividasPorPessoa([
        parcela({ valorPago: 1000, situacao: "paga" }),
        parcela({ situacao: "cancelada" }),
        parcela({ pessoaId: null }),
      ]),
    ).toEqual([]);
  });
});
