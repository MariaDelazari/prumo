import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { base32, cifrar, codigoDoPasso, decifrar, deBase32, passoDoCodigo } from "./totp.ts";

// Vetores oficiais do RFC 6238 (SHA1), segredo "12345678901234567890"; aqui, os 6 últimos dígitos.
const SEGREDO = Buffer.from("12345678901234567890");

describe("TOTP", () => {
  it("bate com os vetores do RFC 6238", () => {
    expect(codigoDoPasso(SEGREDO, Math.floor(59 / 30))).toBe("287082");
    expect(codigoDoPasso(SEGREDO, Math.floor(1111111109 / 30))).toBe("081804");
    expect(codigoDoPasso(SEGREDO, Math.floor(1234567890 / 30))).toBe("005924");
  });

  it("aceita um passo de folga e recusa o resto", () => {
    const agora = 1234567890 * 1000;
    const codigo = codigoDoPasso(SEGREDO, Math.floor(1234567890 / 30));
    expect(passoDoCodigo(SEGREDO, codigo, agora)).toBe(Math.floor(1234567890 / 30));
    expect(passoDoCodigo(SEGREDO, codigo, agora + 30_000)).not.toBeNull();
    expect(passoDoCodigo(SEGREDO, codigo, agora + 120_000)).toBeNull();
    expect(passoDoCodigo(SEGREDO, "12345", agora)).toBeNull();
  });

  it("base32 vai e volta, e a cifra só abre com a chave certa", () => {
    const segredo = randomBytes(20);
    expect(deBase32(base32(segredo)).equals(segredo)).toBe(true);
    const chave = randomBytes(32);
    const cifrado = cifrar(segredo, chave);
    expect(decifrar(cifrado, chave).equals(segredo)).toBe(true);
    expect(() => decifrar(cifrado, randomBytes(32))).toThrow();
  });
});
