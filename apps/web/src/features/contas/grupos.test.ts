import type { Conta } from "@prumo/shared";
import { describe, expect, it } from "vitest";
import { agrupar, somar } from "./grupos.ts";

const conta = (nome: string, tipo: Conta["tipo"], ativa = true, saldoAtual = 100) =>
  ({ id: nome, nome, tipo, ativa, saldoAtual }) as Conta;

describe("agrupar contas", () => {
  it("ativas por tipo, na ordem dos tipos; inativas no fim; grupos vazios somem", () => {
    const grupos = agrupar([
      conta("Carteira", "carteira"),
      conta("Nubank", "corrente"),
      conta("Antiga", "corrente", false),
    ]);
    expect(grupos.map((g) => [g.titulo, g.contas.map((c) => c.nome)])).toEqual([
      ["Conta corrente", ["Nubank"]],
      ["Carteira (dinheiro)", ["Carteira"]],
      ["Inativas", ["Antiga"]],
    ]);
    expect(somar([conta("A", "corrente", true, 150), conta("B", "carteira", true, -50)])).toBe(100);
  });
});
