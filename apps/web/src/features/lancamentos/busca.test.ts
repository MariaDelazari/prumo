import { describe, expect, it } from "vitest";
import { combinaComBusca } from "./LancamentosPage.tsx";

describe("busca da lista de lançamentos", () => {
  const aluguel = ["Aluguel", "Moradia › Aluguel"];
  const salario = ["Salário mensal", "Salário"];
  const mercado = ["Mercado do mês", "Alimentação › Mercado"];

  it("procura pelo começo das palavras: 'al' acha Aluguel e Alimentação, não 'mensal'", () => {
    expect(combinaComBusca(aluguel, "al")).toBe(true);
    expect(combinaComBusca(mercado, "al")).toBe(true);
    expect(combinaComBusca(salario, "al")).toBe(false);
  });

  it("ignora acentos e maiúsculas; com várias palavras, todas precisam aparecer", () => {
    expect(combinaComBusca(mercado, "ALIMENTACAO")).toBe(true);
    expect(combinaComBusca(mercado, "mercado ali")).toBe(true);
    expect(combinaComBusca(mercado, "mercado aluguel")).toBe(false);
  });

  it("busca vazia aceita tudo; campos vazios não atrapalham", () => {
    expect(combinaComBusca(aluguel, "  ")).toBe(true);
    expect(combinaComBusca([null, undefined, false, "Aluguel"], "alu")).toBe(true);
  });
});
