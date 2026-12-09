import { describe, expect, it } from "vitest";
import { contaSchema } from "./contas.ts";

const BANCO = "0190f3c4-0000-7000-8000-000000000000";
const base = { nome: "Nubank", saldoInicial: 0, dataSaldoInicial: "2026-12-01", ativa: true };

function campos(dados: object) {
  const r = contaSchema.safeParse(dados);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
}

describe("contaSchema", () => {
  it("aceita conta corrente com instituição e saldo negativo", () => {
    expect(
      campos({ ...base, tipo: "corrente", instituicaoId: BANCO, saldoInicial: -1500 }),
    ).toEqual([]);
  });

  it("aceita carteira sem instituição", () => {
    expect(campos({ ...base, tipo: "carteira", instituicaoId: null })).toEqual([]);
  });

  it("exige instituição para conta bancária e recusa em carteira", () => {
    expect(campos({ ...base, tipo: "poupanca", instituicaoId: null })).toEqual(["instituicaoId"]);
    expect(campos({ ...base, tipo: "carteira", instituicaoId: BANCO })).toEqual(["instituicaoId"]);
  });

  it("recusa centavos fracionados e datas inválidas", () => {
    expect(campos({ ...base, tipo: "outra", instituicaoId: null, saldoInicial: 10.5 })).toEqual([
      "saldoInicial",
    ]);
    expect(
      campos({ ...base, tipo: "outra", instituicaoId: null, dataSaldoInicial: "2026-02-30" }),
    ).toEqual(["dataSaldoInicial"]);
  });
});
