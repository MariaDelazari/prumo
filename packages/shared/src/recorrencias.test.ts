import { describe, expect, it } from "vitest";
import { limiteDeGeracao, ocorrencias, recorrenciaSchema } from "./recorrencias.ts";

const mensal = {
  frequencia: "mensal" as const,
  dia: 5,
  mes: null,
  inicio: "2026-12-01",
  fim: null,
};

describe("ocorrencias", () => {
  it("mensal: a partir do início, até a data pedida", () => {
    expect(ocorrencias(mensal, "2027-02-10")).toEqual(["2026-12-05", "2027-01-05", "2027-02-05"]);
  });

  it("pula o mês do início se o dia já passou", () => {
    expect(ocorrencias({ ...mensal, inicio: "2026-12-10" }, "2027-01-31")).toEqual(["2027-01-05"]);
  });

  it("dia 31 vira o último dia dos meses curtos", () => {
    expect(ocorrencias({ ...mensal, dia: 31, inicio: "2027-01-01" }, "2027-04-30")).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  it("respeita o fim da regra", () => {
    expect(ocorrencias({ ...mensal, fim: "2027-01-05" }, "2027-12-31")).toEqual([
      "2026-12-05",
      "2027-01-05",
    ]);
  });

  it("anual: no mês e dia escolhidos", () => {
    const anual = {
      frequencia: "anual" as const,
      dia: 29,
      mes: 2,
      inicio: "2027-03-01",
      fim: null,
    };
    expect(ocorrencias(anual, "2029-12-31")).toEqual(["2028-02-29", "2029-02-28"]);
  });
});

describe("ocorrencias semanais e a cada N meses", () => {
  it("semanal: o dia da semana escolhido, a cada N semanas", () => {
    // 2026-12-01 é uma terça; dia 5 = sexta.
    const semanal = {
      frequencia: "semanal" as const,
      dia: 5,
      mes: null,
      inicio: "2026-12-01",
      fim: null,
    };
    expect(ocorrencias(semanal, "2026-12-20")).toEqual(["2026-12-04", "2026-12-11", "2026-12-18"]);
    expect(ocorrencias({ ...semanal, intervalo: 2 }, "2026-12-31")).toEqual([
      "2026-12-04",
      "2026-12-18",
    ]);
  });

  it("a cada 2 meses", () => {
    expect(ocorrencias({ ...mensal, intervalo: 2 }, "2027-05-31")).toEqual([
      "2026-12-05",
      "2027-02-05",
      "2027-04-05",
    ]);
  });
});

describe("limiteDeGeracao", () => {
  it("vai até o fim do mês daqui a 2 meses, virando o ano", () => {
    expect(limiteDeGeracao("2026-12-10")).toBe("2027-02-28");
    expect(limiteDeGeracao("2026-01-31")).toBe("2026-03-31");
  });
});

describe("recorrenciaSchema", () => {
  const base = {
    natureza: "despesa",
    descricao: "Internet",
    categoriaId: "0194d1a0-0000-7000-8000-000000000001",
    pessoaId: null,
    classificacao: "fixa",
    observacao: "",
    valor: 9990,
    fim: null,
    frequencia: "mensal",
    dia: 10,
    mes: null,
    inicio: "2026-12-01",
  };

  it("anual exige o mês, e mensal não aceita", () => {
    expect(recorrenciaSchema.safeParse({ ...base, frequencia: "anual" }).success).toBe(false);
    expect(recorrenciaSchema.safeParse({ ...base, mes: 3 }).success).toBe(false);
    expect(recorrenciaSchema.safeParse({ ...base, frequencia: "anual", mes: 3 }).success).toBe(
      true,
    );
  });

  it("fim não pode ser antes do início", () => {
    expect(recorrenciaSchema.safeParse({ ...base, fim: "2026-11-30" }).success).toBe(false);
  });
});
