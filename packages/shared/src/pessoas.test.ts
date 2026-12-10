import { describe, expect, it } from "vitest";
import { cnpjValido, cpfValido, pessoaSchema } from "./pessoas.ts";

const base = {
  tipo: "juridica",
  nome: "Omega Sistemas",
  documento: null,
  relacionamentos: ["fornecedor"],
  telefone: null,
  email: null,
  observacao: null,
  ativa: true,
};

function campos(dados: object) {
  const r = pessoaSchema.safeParse({ ...base, ...dados });
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
}

describe("pessoas", () => {
  it("confere os dígitos de CPF e CNPJ", () => {
    expect(cpfValido("52998224725")).toBe(true);
    expect(cpfValido("52998224724")).toBe(false);
    expect(cpfValido("11111111111")).toBe(false);
    expect(cnpjValido("11222333000181")).toBe(true);
    expect(cnpjValido("11222333000180")).toBe(false);
  });

  it("guarda documento e telefone só com números", () => {
    const r = pessoaSchema.parse({
      ...base,
      documento: "11.222.333/0001-81",
      telefone: "(51) 99999-8888",
    });
    expect(r.documento).toBe("11222333000181");
    expect(r.telefone).toBe("51999998888");
  });

  it("valida o documento conforme o tipo", () => {
    expect(campos({ documento: "11222333000181" })).toEqual([]);
    expect(campos({ tipo: "fisica", documento: "11222333000181" })).toEqual(["documento"]);
    expect(campos({ tipo: "fisica", documento: "529.982.247-25" })).toEqual([]);
  });

  it("exige um relacionamento e aceita vários, sem repetir", () => {
    expect(campos({ relacionamentos: [] })).toEqual(["relacionamentos"]);
    const r = pessoaSchema.parse({ ...base, relacionamentos: ["credor", "credor", "cliente"] });
    expect(r.relacionamentos).toEqual(["credor", "cliente"]);
  });

  it("recusa telefone e e-mail inválidos", () => {
    expect(campos({ telefone: "1234", email: "nao-e-email" })).toEqual(["telefone", "email"]);
  });
});
