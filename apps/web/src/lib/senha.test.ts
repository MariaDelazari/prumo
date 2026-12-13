import { describe, expect, it } from "vitest";
import { gerarSenha } from "./senha.ts";

describe("gerarSenha", () => {
  it("4 blocos de 4, sem caracteres que se confundem, e diferente a cada vez", () => {
    const senhas = Array.from({ length: 50 }, gerarSenha);
    for (const senha of senhas) {
      expect(senha).toMatch(/^[a-zA-Z0-9]{4}(-[a-zA-Z0-9]{4}){3}$/);
      expect(senha).not.toMatch(/[l1IO0]/);
    }
    expect(new Set(senhas).size).toBe(senhas.length);
  });
});
