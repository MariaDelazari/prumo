import { describe, expect, it } from "vitest";
import {
  diasEntre,
  formatarData,
  formatarDocumento,
  formatarReais,
  formatarTelefone,
  nomeMes,
  periodoDoMes,
  somarDias,
} from "./formatos.ts";

describe("formatos", () => {
  it("reais a partir de centavos, com sinal e milhar", () => {
    // O espaço depois de "R$" é o que não quebra linha, como o navegador formata.
    const reais = (centavos: number) => formatarReais(centavos).replace(/\u00a0/g, " ");
    expect(reais(123456)).toBe("R$ 1.234,56");
    expect(reais(5)).toBe("R$ 0,05");
    expect(reais(-2500)).toBe("-R$ 25,00");
  });

  it("datas da API sem o fuso mudar o dia", () => {
    expect(formatarData("2026-12-01")).toBe("01/12/2026");
    expect(somarDias("2026-12-28", 7)).toBe("2027-01-04");
    expect(somarDias("2028-02-28", 1)).toBe("2028-02-29");
    expect(diasEntre("2026-12-01", "2026-12-31")).toBe(30);
    expect(diasEntre("2026-12-31", "2026-12-01")).toBe(-30);
  });

  it("mês por extenso e o período do mês (fevereiro bissexto)", () => {
    expect(nomeMes("2026-12")).toBe("Dezembro de 2026");
    expect(periodoDoMes("2028-02")).toEqual({ de: "2028-02-01", ate: "2028-02-29" });
    expect(periodoDoMes("2027-02")).toEqual({ de: "2027-02-01", ate: "2027-02-28" });
  });

  it("CPF, CNPJ e telefone conforme a quantidade de dígitos, também pela metade", () => {
    expect(formatarDocumento("12345678909")).toBe("123.456.789-09");
    expect(formatarDocumento("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatarDocumento("1234")).toBe("123.4");
    expect(formatarDocumento(null)).toBe("");
    expect(formatarTelefone("51999998888")).toBe("(51) 99999-8888");
    expect(formatarTelefone("5133334444")).toBe("(51) 3333-4444");
    expect(formatarTelefone("(51) 9")).toBe("(51) 9");
  });
});
