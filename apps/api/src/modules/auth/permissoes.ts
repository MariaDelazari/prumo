import { type Acao, ACOES_DA_AREA, type Area, NOMES_AREA, pode } from "@prumo/shared";
import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors.ts";
import { usuarioAtual } from "./autenticar.ts";

/** Sem regra especial, a ação vem do método: consultar, cadastrar, editar ou excluir. */
const PELO_METODO: Record<string, Acao> = {
  GET: "ver",
  HEAD: "ver",
  POST: "criar",
  PUT: "editar",
  PATCH: "editar",
  DELETE: "excluir",
};

/** Ex.: ["POST", /^\/[^/]+\/cancelar$/, "cancelar"]; o caminho é relativo à rota montada. */
export type Regra = [metodo: string, caminho: RegExp, acao: Acao];

/**
 * Exige do grupo do usuário a ação da rota naquela tela. A ação vem das `regras` (pagar,
 * estornar...) ou, sem regra, do método HTTP. Com `listasLivres`, consultar é livre: são as
 * listas que as outras telas usam para escolher (contas, categorias...), sempre só do usuário.
 */
export function exigir(
  area: Area,
  opcoes: { listasLivres?: boolean; regras?: Regra[] } = {},
): RequestHandler {
  return (req, _res, next) => {
    const regra = opcoes.regras?.find(([m, caminho]) => m === req.method && caminho.test(req.path));
    const acao = regra?.[2] ?? PELO_METODO[req.method] ?? "editar";
    if (acao === "ver" && opcoes.listasLivres) return next();
    if (!pode(usuarioAtual(req).permissoes, area, acao)) {
      const nome = ACOES_DA_AREA[area].find((a) => a.acao === acao)?.nome.toLowerCase() ?? acao;
      throw new AppError(
        acao === "ver"
          ? `Seu grupo de permissões não tem acesso a ${NOMES_AREA[area].nome}.`
          : `Seu grupo de permissões não libera: ${nome}.`,
        403,
      );
    }
    next();
  };
}
