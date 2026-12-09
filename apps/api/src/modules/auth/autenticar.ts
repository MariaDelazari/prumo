import type { UsuarioSessao } from "@prumo/shared";
import type { Request, RequestHandler } from "express";
import { AppError } from "../../shared/errors.ts";
import { validarSessao } from "./auth.service.ts";
import { lerTokenSessao, limparCookieSessao } from "./cookie.ts";

const MENSAGEM_SESSAO = "Sua sessão expirou. Entre novamente.";

/** Exige uma sessão válida. Todas as rotas depois dele são protegidas. */
export const autenticar: RequestHandler = async (req, res, next) => {
  const token = lerTokenSessao(req);
  const sessao = token ? await validarSessao(token) : null;

  if (!sessao) {
    if (token) limparCookieSessao(res);
    throw new AppError(MENSAGEM_SESSAO, 401);
  }

  req.usuario = sessao.usuario;
  req.sessaoId = sessao.sessaoId;
  next();
};

/** Usuário da requisição autenticada. */
export function usuarioAtual(req: Request): UsuarioSessao {
  if (!req.usuario) throw new AppError(MENSAGEM_SESSAO, 401);
  return req.usuario;
}
