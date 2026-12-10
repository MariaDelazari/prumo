import { describe, expect, it } from "vitest";
import { transferenciaSchema } from "./transferencias.ts";

const base = {
  contaOrigemId: "0194d1a0-0000-7000-8000-000000000001",
  contaDestinoId: "0194d1a0-0000-7000-8000-000000000002",
  data: "2026-12-10",
  valor: 5000,
  descricao: "",
};

describe("transferenciaSchema", () => {
  it("aceita contas diferentes e troca descrição vazia por null", () => {
    expect(transferenciaSchema.parse(base).descricao).toBeNull();
  });

  it("recusa a mesma conta nos dois lados, com o erro no destino", () => {
    const r = transferenciaSchema.safeParse({ ...base, contaDestinoId: base.contaOrigemId });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["contaDestinoId"]);
  });

  it("recusa valor zero", () => {
    expect(transferenciaSchema.safeParse({ ...base, valor: 0 }).success).toBe(false);
  });
});
