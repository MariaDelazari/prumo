// @vitest-environment jsdom
import type { ParcelaLista } from "@prumo/shared";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { erroDaApi, renderizar, sessaoCom, simularApi } from "../../test/tela.tsx";
import { RelatorioLancamentos } from "./RelatorioLancamentos.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const parcela = (i: number): ParcelaLista => ({
  id: `p${i}`,
  lancamentoId: `l${i}`,
  numero: 1,
  totalParcelas: 1,
  natureza: "despesa",
  descricao: `Compra ${i}`,
  categoriaId: null,
  pessoaId: null,
  recorrenciaId: null,
  cartaoId: null,
  faturaId: null,
  vencimento: "2099-12-10",
  valor: 1000,
  valorPago: 0,
  situacao: "pendente",
  juros: 0,
  lancamentoComPagamento: false,
});

const linhas = () => document.querySelectorAll("tbody tr").length;
const sessao = sessaoCom("relatorios.ver", "relatorios.exportar");

describe("relatório de lançamentos", () => {
  it("período longo: desenha 500 linhas, soma todas e mostra o resto quando pedir", async () => {
    simularApi({
      "/auth/sessao": sessao,
      "/lancamentos/parcelas": Array.from({ length: 600 }, (_, i) => parcela(i)),
    });
    renderizar(<RelatorioLancamentos />);

    expect(await screen.findByText("600 parcelas")).toBeTruthy();
    expect(linhas()).toBe(500);
    // O total do rodapé já soma as 600 (600 × R$ 10,00), não só as desenhadas.
    expect(document.querySelector("tfoot")?.textContent).toContain("6.000,00");

    fireEvent.click(screen.getByRole("button", { name: /Mostrar todas as 600 parcelas/ }));
    expect(linhas()).toBe(600);
  });

  it("ao imprimir (Baixar PDF), desenha todas as linhas antes", async () => {
    simularApi({
      "/auth/sessao": sessao,
      "/lancamentos/parcelas": Array.from({ length: 600 }, (_, i) => parcela(i)),
    });
    renderizar(<RelatorioLancamentos />);
    await screen.findByText("600 parcelas");

    window.dispatchEvent(new Event("beforeprint"));
    expect(linhas()).toBe(600);
  });

  it("período grande demais: mostra o aviso da API, sem lista nem totais errados", async () => {
    simularApi({
      "/auth/sessao": sessao,
      "/lancamentos/parcelas": erroDaApi(
        422,
        "O período escolhido tem mais de 10.000 parcelas. Escolha um período menor.",
      ),
    });
    renderizar(<RelatorioLancamentos />);

    expect(await screen.findByText(/Escolha um período menor/)).toBeTruthy();
    expect(document.querySelector("table")).toBeNull();
  });
});
