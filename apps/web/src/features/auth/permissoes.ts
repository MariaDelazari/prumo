import { type Area, type Nivel, pode } from "@prumo/shared";
import { useLocation } from "react-router";
import { useSessao } from "./api.ts";

/**
 * A área de cada tela, pelo caminho. Null é livre para todos: o Dashboard (cada painel
 * confere a sua área), Segurança e a entrada de Configurações (que abre a primeira aba liberada).
 */
export function areaDoCaminho(caminho: string): Area | null {
  const [, raiz, aba] = caminho.split("/");
  if (raiz === "lancamentos") return "lancamentos";
  if (raiz === "pessoas") return "pessoas";
  if (raiz === "orcamento" || raiz === "metas") return "planejamento";
  if (raiz === "relatorios") return "relatorios";
  // Histórico: cada um vê o que fez, então é livre.
  if (raiz === "configuracoes" && aba && aba !== "seguranca" && aba !== "historico") {
    return aba === "usuarios" ? "usuarios" : "cadastros";
  }
  return null;
}

/** `pode(area, nivel)`: o grupo do usuário libera a área nesse nível? */
export function useAcesso() {
  const { data: usuario } = useSessao();
  const permissoes = usuario?.permissoes ?? {};
  return (area: Area | null, nivel: Nivel = "ver") => !area || pode(permissoes, area, nivel);
}

/** Quem só vê a área da tela atual não recebe os botões de salvar, excluir e cadastrar. */
export function usePodeEditarAqui(): boolean {
  const { pathname } = useLocation();
  return useAcesso()(areaDoCaminho(pathname), "editar");
}
