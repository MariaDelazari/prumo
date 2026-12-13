import "./navegador.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { ProvedorTema } from "../app/modo-tema.tsx";

/** Resposta de erro da API, como o backend manda (status e mensagem). */
export const erroDaApi = (status: number, mensagem: string) =>
  new Response(JSON.stringify({ mensagem }), { status });

/**
 * Simula a API: cada chave é o começo do caminho (sem /api) e o valor é o JSON devolvido
 * (ou uma Response, para erros). O que não estiver na lista devolve uma lista vazia.
 */
export function simularApi(respostas: Record<string, unknown>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (entrada) => {
    const caminho = String(entrada).replace(/^\/api/, "");
    const chave = Object.keys(respostas)
      .filter((k) => caminho.startsWith(k))
      .sort((a, b) => b.length - a.length)[0];
    const valor = chave === undefined ? [] : respostas[chave];
    return valor instanceof Response ? valor.clone() : new Response(JSON.stringify(valor));
  });
}

/** Sessão de quem pode tudo nas áreas pedidas (ex.: "relatorios.ver"). */
export const sessaoCom = (...permissoes: string[]) => ({
  usuario: { id: "eu", nome: "Maria", permissoes, administrador: false },
});

/** Desenha a tela com os mesmos provedores do app (dados, tema, rotas). */
export function renderizar(tela: ReactNode, rota = "/") {
  const dados = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={dados}>
      <ProvedorTema>
        <MemoryRouter initialEntries={[rota]}>{tela}</MemoryRouter>
      </ProvedorTema>
    </QueryClientProvider>,
  );
}
