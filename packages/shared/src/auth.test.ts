import { describe, expect, it } from "vitest";
import { loginSchema } from "./auth.ts";

describe("loginSchema", () => {
  it("normaliza o e-mail para minúsculas e sem espaços", () => {
    const resultado = loginSchema.parse({ email: "  Maria@Exemplo.COM ", senha: "x" });
    expect(resultado.email).toBe("maria@exemplo.com");
  });

  it("rejeita campos desconhecidos", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", senha: "x", admin: true }).success).toBe(
      false,
    );
  });

  it("rejeita senha vazia e e-mail inválido com mensagens em português", () => {
    const resultado = loginSchema.safeParse({ email: "invalido", senha: "" });
    expect(resultado.success).toBe(false);
    const mensagens = resultado.error?.issues.map((issue) => issue.message);
    expect(mensagens).toContain("Informe um e-mail válido.");
    expect(mensagens).toContain("Informe a senha.");
  });

  it("rejeita senha acima do tamanho máximo", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", senha: "x".repeat(129) }).success).toBe(false);
  });
});
