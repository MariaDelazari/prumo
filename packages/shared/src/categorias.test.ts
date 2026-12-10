import { describe, expect, it } from "vitest";
import { categoriaSchema } from "./categorias.ts";

const MAE = "0190f3c4-0000-7000-8000-000000000000";

function campos(dados: object) {
  const r = categoriaSchema.safeParse({
    nome: "Alimentação",
    tipo: "despesa",
    paiId: null,
    icone: "mercado",
    cor: "verde",
    ativa: true,
    ...dados,
  });
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
}

describe("categoriaSchema", () => {
  it("exige ícone e cor na categoria principal", () => {
    expect(campos({})).toEqual([]);
    expect(campos({ icone: null, cor: null })).toEqual(["icone", "cor"]);
  });

  it("subcategoria usa os da mãe: não aceita ícone nem cor próprios", () => {
    expect(campos({ paiId: MAE, icone: null, cor: null })).toEqual([]);
    expect(campos({ paiId: MAE })).toEqual(["icone", "cor"]);
  });
});
