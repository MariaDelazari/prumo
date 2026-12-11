import { type Area, NOMES_AREA, pode } from "@prumo/shared";
import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors.ts";
import { usuarioAtual } from "./autenticar.ts";

const LEITURA = new Set(["GET", "HEAD"]);

/**
 * Exige do grupo do usuário a área da rota: consultar pede "ver"; criar, alterar e excluir
 * pedem "editar". Com `listasLivres`, consultar é livre: são as listas que as outras telas
 * usam para escolher (contas, categorias, pessoas...), sempre só dos dados do próprio usuário.
 */
export function exigir(area: Area, opcoes: { listasLivres?: boolean } = {}): RequestHandler {
  return (req, _res, next) => {
    const leitura = LEITURA.has(req.method);
    if (leitura && opcoes.listasLivres) return next();
    const { permissoes } = usuarioAtual(req);
    if (!pode(permissoes, area, leitura ? "ver" : "editar")) {
      const nome = NOMES_AREA[area].nome;
      throw new AppError(
        leitura
          ? `Seu grupo de permissões não tem acesso a ${nome}.`
          : `Seu grupo de permissões só permite consultar ${nome}.`,
        403,
      );
    }
    next();
  };
}
