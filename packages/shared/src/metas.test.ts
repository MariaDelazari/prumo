import { describe, expect, it } from "vitest";
import { evolucaoMeta, type MovimentoMeta, progressoMeta } from "./metas.ts";

const ana = { id: "a", nome: "Ana" };
const bia = { id: "b", nome: "Bia" };

function mov(data: string, valor: number, autor = ana, tipo: "aporte" | "retirada" = "aporte") {
  return { id: data + valor, tipo, valor, data, observacao: null, autor } as MovimentoMeta;
}

function meta(movimentos: MovimentoMeta[], valorAlvo = 1000, prazo: string | null = null) {
  const guardado = movimentos.reduce((s, m) => s + (m.tipo === "aporte" ? m.valor : -m.valor), 0);
  return { valorAlvo, prazo, guardado, movimentos };
}

describe("progressoMeta", () => {
  it("marca o último marco alcançado e quanto falta", () => {
    const p = progressoMeta(meta([mov("2026-12-01", 520)]), "2026-12-10");
    expect(p.percentual).toBe(52);
    expect(p.marco).toBe(50);
    expect(p.falta).toBe(480);
  });

  it("conta meses seguidos guardando; o mês atual vazio ainda não quebra", () => {
    const movs = [mov("2026-09-05", 10), mov("2026-10-05", 10), mov("2026-11-05", 10)];
    expect(progressoMeta(meta(movs), "2026-12-10").sequencia).toBe(3);
    expect(progressoMeta(meta([...movs, mov("2026-12-01", 5)]), "2026-12-10").sequencia).toBe(4);
    // Novembro sem guardar quebra a sequência.
    expect(progressoMeta(meta(movs.slice(0, 2)), "2026-12-10").sequencia).toBe(0);
  });

  it("prevê a chegada pelo ritmo dos últimos 3 meses", () => {
    const movs = [mov("2026-10-01", 100), mov("2026-11-01", 100), mov("2026-12-01", 100)];
    const p = progressoMeta(meta(movs), "2026-12-10");
    expect(p.ritmo).toBe(100);
    expect(p.previsao).toBe("2027-07"); // faltam 700: 7 meses
  });

  it("com prazo, diz quanto guardar por mês contando o atual", () => {
    const p = progressoMeta(meta([], 1200, "2027-05-31"), "2026-12-10");
    expect(p.necessarioPorMes).toBe(200); // dezembro a maio: 6 meses
  });

  it("separa quanto cada pessoa guardou", () => {
    const movs = [
      mov("2026-12-01", 300, bia),
      mov("2026-12-02", 100),
      mov("2026-12-03", 50, bia, "retirada"),
    ];
    const p = progressoMeta(meta(movs), "2026-12-10");
    expect(p.porPessoa).toEqual([
      { pessoa: bia, total: 250 },
      { pessoa: ana, total: 100 },
    ]);
  });

  it("guarda o dia em que cada marco foi alcançado", () => {
    const movs = [mov("2026-10-01", 300), mov("2026-11-01", 300), mov("2026-12-01", 500)];
    expect(progressoMeta(meta(movs), "2026-12-10").datasMarcos).toEqual({
      25: "2026-10-01",
      50: "2026-11-01",
      75: "2026-12-01",
      100: "2026-12-01",
    });
  });
});

describe("evolucaoMeta", () => {
  it("soma o que veio antes da janela e mostra cada mês", () => {
    const movs = [
      mov("2026-01-01", 100),
      mov("2026-11-05", 50),
      mov("2026-12-01", 30, ana, "retirada"),
    ];
    expect(evolucaoMeta(meta(movs), "2026-12-10", 3)).toEqual([
      { mes: "2026-10", liquido: 0, acumulado: 100 },
      { mes: "2026-11", liquido: 50, acumulado: 150 },
      { mes: "2026-12", liquido: -30, acumulado: 120 },
    ]);
  });
});
