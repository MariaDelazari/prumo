import type { CookieOptions, Request, Response } from "express";
import { emProducao } from "../../config/env.ts";

/**
 * Em produção usamos o prefixo __Host-: o navegador só aceita o cookie se vier por HTTPS,
 * sem domínio e com path "/", o que impede que subdomínios o sobrescrevam.
 */
export const NOME_COOKIE_SESSAO = emProducao ? "__Host-prumo_sessao" : "prumo_sessao";

const opcoesBase: CookieOptions = {
  httpOnly: true,
  secure: emProducao,
  sameSite: "strict",
  path: "/",
};

export function gravarCookieSessao(res: Response, token: string, expiraEm: Date): void {
  res.cookie(NOME_COOKIE_SESSAO, token, { ...opcoesBase, expires: expiraEm });
}

export function limparCookieSessao(res: Response): void {
  res.clearCookie(NOME_COOKIE_SESSAO, opcoesBase);
}

export function lerTokenSessao(req: Request): string | undefined {
  const token: unknown = req.cookies?.[NOME_COOKIE_SESSAO];
  return typeof token === "string" && token.length > 0 && token.length <= 100 ? token : undefined;
}
