// @vitest-environment jsdom
import { ACOES_DA_AREA, type Lancamento } from "@prumo/shared";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderizar, sessaoCom, simularApi } from "../../test/tela.tsx";
import { LancamentoCadastroPage } from "./LancamentoCadastroPage.tsx";

const ID = "01a2a0a0-0000-7000-8000-00000000000a";
const PARCELA = "01a2a0a0-0000-7000-8000-00000000000b";
const CURSOS = "01a2a0a0-0000-7000-8000-00000000000c";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const janeiro: Lancamento = {
  id: ID,
  natureza: "despesa",
  descricao: "Plano do curso",
  data: "2099-01-16",
  categoriaId: CURSOS,
  pessoaId: null,
  classificacao: "fixa",
  observacao: null,
  valorTotal: 18308,
  valorEmprestado: null,
  desembolso: null,
  canceladoEm: null,
  motivoCancelamento: null,
  perda: null,
  versao: 1,
  recorrenciaId: null,
  cartaoId: null,
  parcelas: [
    {
      id: PARCELA,
      numero: 1,
      vencimento: "2099-01-16",
      valor: 18308,
      valorPago: 0,
      situacao: "pendente",
      faturaId: null,
      baixas: [],
    },
  ],
};

function abrirEdicao() {
  const fetch = simularApi({
    "/auth/sessao": sessaoCom(
      ...ACOES_DA_AREA.lancamentos.map(({ acao }) => `lancamentos.${acao}`),
    ),
    [`/lancamentos/${ID}`]: janeiro,
    "/historico": { itens: [], temMais: false },
    "/categorias": [
      {
        id: "cursos",
        nome: "Cursos",
        tipo: "despesa",
        paiId: null,
        icone: "educacao",
        cor: "azul",
        ativa: true,
      },
    ],
  });
  renderizar(
    <Routes>
      <Route path="/lancamentos/:id" element={<LancamentoCadastroPage />} />
    </Routes>,
    `/lancamentos/${ID}`,
  );
  return fetch;
}

const salvar = () => fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
const enviouEdicao = (fetch: ReturnType<typeof simularApi>) =>
  fetch.mock.calls.some(([, opcoes]) => opcoes?.method === "PUT");

describe("vencimento digitado com o ano errado", () => {
  it("pergunta antes de salvar um vencimento de quase um ano atrás", async () => {
    const fetch = abrirEdicao();
    const campo = (await screen.findByLabelText("Vencimento")) as HTMLInputElement;
    fireEvent.change(campo, { target: { value: "2026-01-06" } });
    salvar();

    expect(
      (await screen.findAllByText("Esse vencimento já passou faz tempo")).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/06\/01\/2026 foi há \d+ meses/).length).toBeGreaterThan(0);
    expect(enviouEdicao(fetch)).toBe(false);
  });

  it("vencimento no futuro salva direto, sem pergunta", async () => {
    const fetch = abrirEdicao();
    const campo = (await screen.findByLabelText("Vencimento")) as HTMLInputElement;
    fireEvent.change(campo, { target: { value: "2099-02-16" } });
    salvar();

    await vi.waitFor(() => expect(enviouEdicao(fetch)).toBe(true));
    expect(screen.queryByText("Esse vencimento já passou faz tempo")).toBeNull();
  });
});
