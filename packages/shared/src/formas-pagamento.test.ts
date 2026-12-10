import { describe, expect, it } from "vitest";
import { formaPagamentoSchema } from "./formas-pagamento.ts";

const CONTA = "0190f3c4-0000-7000-8000-000000000000";

function campos(dados: object) {
  const r = formaPagamentoSchema.safeParse({ nome: "PIX Nubank", ativa: true, ...dados });
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
}

describe("formaPagamentoSchema", () => {
  it("aceita forma com ou sem conta padrão", () => {
    expect(campos({ tipo: "pix", contaId: CONTA })).toEqual([]);
    expect(campos({ tipo: "boleto", contaId: null })).toEqual([]);
  });

  it("recusa conta padrão no cartão de crédito", () => {
    expect(campos({ tipo: "credito", contaId: CONTA })).toEqual(["contaId"]);
    expect(campos({ tipo: "credito", contaId: null })).toEqual([]);
  });

  it("recusa tipo desconhecido", () => {
    expect(campos({ tipo: "cheque", contaId: null })).toEqual(["tipo"]);
  });
});
