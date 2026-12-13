import { describe, expect, it } from "vitest";
import { areaDoCaminho } from "./permissoes.ts";

describe("areaDoCaminho", () => {
  it("cada tela pede a permissão da sua área; o resto é livre", () => {
    expect(areaDoCaminho("/lancamentos/123")).toBe("lancamentos");
    expect(areaDoCaminho("/metas")).toBe("metas");
    expect(areaDoCaminho("/configuracoes/subcategorias/1")).toBe("categorias");
    expect(areaDoCaminho("/configuracoes/formas-pagamento")).toBe("formas_pagamento");
    expect(areaDoCaminho("/configuracoes/usuarios/grupos/1")).toBe("grupos");
    expect(areaDoCaminho("/configuracoes/usuarios/1")).toBe("usuarios");
    expect(areaDoCaminho("/configuracoes")).toBeNull();
    expect(areaDoCaminho("/")).toBeNull();
    expect(areaDoCaminho("/perfil")).toBeNull();
  });
});
