import { type Acao, type Area, pode } from "@prumo/shared";
import { useLocation } from "react-router";
import { useSessao } from "./api.ts";

/**
 * A área de cada tela, pelo caminho. Null é livre para todos: o Dashboard (cada painel
 * confere a sua área), Segurança e a entrada de Configurações (que abre a primeira aba liberada).
 */
export function areaDoCaminho(caminho: string): Area | null {
  const [, raiz, aba, sub] = caminho.split("/");
  if (raiz === "lancamentos") return "lancamentos";
  if (raiz === "pessoas") return "pessoas";
  if (raiz === "orcamento") return "orcamento";
  if (raiz === "metas") return "metas";
  if (raiz === "relatorios") return "relatorios";
  if (raiz !== "configuracoes" || !aba) return null;
  // Configurações: cada aba é a tela de um cadastro (e Logs, de Administração).
  const DA_ABA: Record<string, Area> = {
    contas: "contas",
    "formas-pagamento": "formas_pagamento",
    categorias: "categorias",
    subcategorias: "categorias",
    instituicoes: "instituicoes",
    logs: "logs",
    usuarios: sub === "grupos" ? "grupos" : "usuarios",
  };
  return DA_ABA[aba] ?? null;
}

/** `pode(area, acao)`: o grupo do usuário libera essa ação nessa tela? Sem área, é livre. */
export function useAcesso() {
  const { data: usuario } = useSessao();
  const permissoes = usuario?.permissoes ?? [];
  return (area: Area | null, acao: Acao = "ver") => !area || pode(permissoes, area, acao);
}

/** A ação na tela atual (pelo caminho), ex.: `usePodeAqui("excluir")`. */
export function usePodeAqui(acao: Acao): boolean {
  const { pathname } = useLocation();
  return useAcesso()(areaDoCaminho(pathname), acao);
}
