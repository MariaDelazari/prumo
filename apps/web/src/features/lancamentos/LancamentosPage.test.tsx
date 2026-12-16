// @vitest-environment jsdom
import { ACOES_DA_AREA, type ParcelaLista } from "@prumo/shared";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderizar, sessaoCom, simularApi } from "../../test/tela.tsx";
import { LancamentosPage } from "./LancamentosPage.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const hojeMes = new Date().toLocaleDateString("sv-SE").slice(0, 7);

const parcela = (descricao: string, dados: Partial<ParcelaLista>): ParcelaLista => ({
  id: descricao,
  lancamentoId: `l-${descricao}`,
  numero: 1,
  totalParcelas: 1,
  natureza: "despesa",
  descricao,
  categoriaId: null,
  pessoaId: null,
  recorrenciaId: null,
  cartaoId: null,
  faturaId: null,
  vencimento: `${hojeMes}-28`,
  valor: 1000,
  valorPago: 0,
  situacao: "pendente",
  juros: 0,
  lancamentoComPagamento: false,
  ...dados,
});

/** Abre o menu "⋯" da linha e devolve as opções. */
async function opcoesDoMenu(descricao: string) {
  const linha = (await screen.findByText(descricao)).closest("tr") as HTMLElement;
  fireEvent.click(within(linha).getByRole("button", { name: "Mais ações" }));
  const menus = await screen.findAllByRole("menu");
  const menu = menus.at(-1) as HTMLElement;
  return within(menu)
    .getAllByRole("menuitem")
    .map((item) => item.textContent);
}

describe("lista de contas: menu ⋯", () => {
  it("só oferece Cancelar e Excluir quando nada do lançamento foi pago", async () => {
    simularApi({
      "/auth/sessao": sessaoCom(
        ...ACOES_DA_AREA.lancamentos.map(({ acao }) => `lancamentos.${acao}`),
      ),
      "/lancamentos/parcelas": [
        parcela("Mercado", {}),
        // Parcela 2 de 2 em aberto, mas a 1ª já foi paga.
        parcela("TV parcelada", { numero: 2, totalParcelas: 2, lancamentoComPagamento: true }),
      ],
    });
    renderizar(<LancamentosPage />, "/lancamentos?filtro=todos");

    expect(await opcoesDoMenu("Mercado")).toEqual(["Editar", "Cancelar", "Excluir"]);
    expect(await opcoesDoMenu("TV parcelada")).toEqual(["Editar"]);
  });

  it("Todos os meses: a lista busca sem período e oferece voltar ao mês", async () => {
    const fetch = simularApi({
      "/auth/sessao": sessaoCom(
        ...ACOES_DA_AREA.lancamentos.map(({ acao }) => `lancamentos.${acao}`),
      ),
      "/lancamentos/parcelas": [parcela("Aluguel de 2024", { vencimento: "2024-03-05" })],
    });
    renderizar(<LancamentosPage />, "/lancamentos?filtro=todos&mes=todos");

    expect(await screen.findByText("Aluguel de 2024")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Voltar ao mês" })).toBeTruthy();
    const pedidos = fetch.mock.calls.map(([url]) => String(url));
    expect(pedidos).toContain("/api/lancamentos/parcelas?");
  });

  it("Excluir pede confirmação e só então chama a API", async () => {
    const fetch = simularApi({
      "/auth/sessao": sessaoCom(
        ...ACOES_DA_AREA.lancamentos.map(({ acao }) => `lancamentos.${acao}`),
      ),
      "/lancamentos/parcelas": [parcela("Lançado errado", {})],
    });
    renderizar(<LancamentosPage />, "/lancamentos?filtro=todos");
    const linha = (await screen.findByText("Lançado errado")).closest("tr") as HTMLElement;
    fireEvent.click(within(linha).getByRole("button", { name: "Mais ações" }));
    fireEvent.click(await screen.findByText("Excluir"));

    expect((await screen.findAllByText('Excluir "Lançado errado"?')).length).toBeGreaterThan(0);
    const excluiu = () =>
      fetch.mock.calls.some(
        ([url, opcoes]) => opcoes?.method === "DELETE" && String(url).includes("l-Lançado errado"),
      );
    expect(excluiu()).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await vi.waitFor(() => expect(excluiu()).toBe(true));
  });
});
