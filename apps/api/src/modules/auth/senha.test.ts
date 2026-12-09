import { describe, expect, it } from "vitest";
import { hashSenha, validarPoliticaSenha, verificarSenha } from "./senha.ts";

const EMAIL = "maria@exemplo.com";

describe("validarPoliticaSenha", () => {
  it("aceita uma senha longa e variada", () => {
    expect(validarPoliticaSenha("Girassol-Azul-Montanha", EMAIL)).toEqual([]);
  });

  it.each([
    ["curta demais", "Ab1!xyz"],
    ["acima do máximo", "Ab1!".repeat(40)],
    ["pouca variedade", "aaaaaaaaaaaabbbb"],
    ["sequência óbvia", "minha123456casa"],
    ["palavra óbvia", "MinhaSenhaForte!"],
    ["contém o e-mail", "maria-gosta-de-cafe"],
  ])("recusa senha com %s", (_motivo, senha) => {
    expect(validarPoliticaSenha(senha, EMAIL).length).toBeGreaterThan(0);
  });
});

describe("hash de senha", () => {
  it("usa argon2id e confere apenas a senha correta", async () => {
    const hash = await hashSenha("Girassol-Azul-Montanha");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verificarSenha(hash, "Girassol-Azul-Montanha")).toBe(true);
    expect(await verificarSenha(hash, "girassol-azul-montanha")).toBe(false);
  });

  it("trata hash corrompido como senha incorreta, sem lançar erro", async () => {
    expect(await verificarSenha("hash-invalido", "qualquer")).toBe(false);
  });
});
