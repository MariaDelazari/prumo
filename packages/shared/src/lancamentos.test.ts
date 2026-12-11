import { describe, expect, it } from "vitest";
import { hojeNoBrasil } from "./dinheiro.ts";
import {
  baixaSchema,
  gerarParcelas,
  lancamentoSchema,
  situacaoParcela,
  somarMeses,
} from "./lancamentos.ts";

describe("somarMeses", () => {
  it("mantém o dia e usa o último dia de meses curtos", () => {
    expect(somarMeses("2026-01-31", 1)).toBe("2026-02-28");
    expect(somarMeses("2028-01-31", 1)).toBe("2028-02-29");
    expect(somarMeses("2026-01-31", 2)).toBe("2026-03-31");
    expect(somarMeses("2026-11-15", 3)).toBe("2027-02-15");
  });
});

describe("gerarParcelas", () => {
  it("distribui os centavos e a soma bate com o total", () => {
    const parcelas = gerarParcelas(10_000, 3, "2026-12-10");
    expect(parcelas.map((p) => p.valor)).toEqual([3334, 3333, 3333]);
    expect(parcelas.map((p) => p.vencimento)).toEqual(["2026-12-10", "2027-01-10", "2027-02-10"]);
    for (const [total, vezes] of [
      [1, 1],
      [99_999, 7],
      [123_457, 12],
    ] as const) {
      const soma = gerarParcelas(total, vezes, "2026-01-31").reduce((s, p) => s + p.valor, 0);
      expect(soma).toBe(total);
    }
  });
});

describe("situacaoParcela", () => {
  it("vem do valor pago e do cancelamento", () => {
    expect(situacaoParcela({ valor: 100, valorPago: 0, canceladaEm: null })).toBe("pendente");
    expect(situacaoParcela({ valor: 100, valorPago: 40, canceladaEm: null })).toBe("parcial");
    expect(situacaoParcela({ valor: 100, valorPago: 100, canceladaEm: null })).toBe("paga");
    expect(situacaoParcela({ valor: 100, valorPago: 0, canceladaEm: "x" })).toBe("cancelada");
  });
});

describe("lancamentoSchema", () => {
  const valido = {
    natureza: "despesa",
    descricao: "Mercado",
    data: "2026-12-10",
    categoriaId: "01a25d4d-0f0c-79b8-bf8e-ca2f1d8f861d",
    pessoaId: null,
    classificacao: "variavel",
    observacao: "",
    parcelas: [{ vencimento: "2026-12-10", valor: 4000 }],
    pagamento: null,
  };

  it("aceita e limpa observação vazia", () => {
    expect(lancamentoSchema.parse(valido).observacao).toBeNull();
  });

  it("recusa valor zero ou negativo e decimais", () => {
    for (const valor of [0, -1, 10.5]) {
      const r = lancamentoSchema.safeParse({
        ...valido,
        parcelas: [{ vencimento: "2026-12-10", valor }],
      });
      expect(r.success).toBe(false);
    }
  });
});

describe("data de pagamento", () => {
  const amanha = new Date(Date.now() + 86_400_000).toLocaleDateString("sv-SE", {
    timeZone: "America/Sao_Paulo",
  });
  const baixa = (data: string) =>
    baixaSchema.safeParse({
      contaId: "0193b8a0-0000-7000-8000-000000000000",
      formaPagamentoId: null,
      data,
      valor: 100,
    }).success;

  it("aceita hoje e datas passadas, recusa data futura", () => {
    expect(baixa(hojeNoBrasil())).toBe(true);
    expect(baixa("2026-01-10")).toBe(true);
    expect(baixa(amanha)).toBe(false);
  });
});
