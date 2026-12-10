import { describe, expect, it } from "vitest";
import { type Fatura, faturaDaCompra, situacaoFatura } from "./cartoes.ts";

const nubank = { diaFechamento: 3, diaVencimento: 10 };

describe("faturaDaCompra", () => {
  it("antes do fechamento: fatura que fecha no mesmo mês", () => {
    expect(faturaDaCompra(nubank, "2026-12-02")).toEqual({
      competencia: "2026-12-01",
      fechamento: "2026-12-03",
      vencimento: "2026-12-10",
    });
  });

  it("no dia do fechamento ou depois: fatura seguinte", () => {
    expect(faturaDaCompra(nubank, "2026-12-03").competencia).toBe("2027-01-01");
    expect(faturaDaCompra(nubank, "2026-12-20").vencimento).toBe("2027-01-10");
  });

  it("parcelas caem em faturas seguidas", () => {
    expect([0, 1, 2].map((i) => faturaDaCompra(nubank, "2026-12-20", i).competencia)).toEqual([
      "2027-01-01",
      "2027-02-01",
      "2027-03-01",
    ]);
  });

  it("vencimento antes do fechamento no calendário vai para o mês seguinte", () => {
    const cartao = { diaFechamento: 25, diaVencimento: 5 };
    expect(faturaDaCompra(cartao, "2026-12-10")).toEqual({
      competencia: "2027-01-01",
      fechamento: "2026-12-25",
      vencimento: "2027-01-05",
    });
  });

  it("dia 31 vira o último dia nos meses curtos", () => {
    const cartao = { diaFechamento: 31, diaVencimento: 8 };
    expect(faturaDaCompra(cartao, "2027-02-10").fechamento).toBe("2027-02-28");
  });
});

describe("situacaoFatura", () => {
  const f = (dados: Partial<Fatura>): Fatura => ({
    id: "",
    cartaoId: "",
    competencia: "2027-01-01",
    fechamento: "2027-01-03",
    vencimento: "2027-01-10",
    compras: 1000,
    saldoAnterior: 0,
    total: 1000,
    pago: 0,
    transferido: 0,
    ...dados,
  });

  it("segue a data e o que foi pago", () => {
    expect(situacaoFatura(f({}), "2027-01-01")).toBe("aberta");
    expect(situacaoFatura(f({}), "2027-01-05")).toBe("fechada");
    expect(situacaoFatura(f({ pago: 300 }), "2027-01-05")).toBe("parcial");
    expect(situacaoFatura(f({}), "2027-01-11")).toBe("vencida");
    expect(situacaoFatura(f({ pago: 1000 }), "2027-01-11")).toBe("paga");
    expect(situacaoFatura(f({ total: 0, compras: 0 }), "2027-01-11")).toBe("sem_gastos");
    expect(situacaoFatura(f({ pago: 400, transferido: 600 }), "2027-01-11")).toBe("transferida");
  });
});
