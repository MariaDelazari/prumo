import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../config/env.ts";

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Proteção contra CSRF em profundidade (o cookie já é SameSite=Strict):
 * requisições que alteram dados precisam vir do próprio Prumo.
 */
export const verificarOrigem: RequestHandler = (req, res, next) => {
  if (METODOS_SEGUROS.has(req.method)) return next();

  const site = req.get("sec-fetch-site");
  const origem = req.get("origin");
  const siteInvalido = site !== undefined && site !== "same-origin" && site !== "none";
  const origemInvalida = origem !== undefined && origem !== env.APP_ORIGIN;

  if (siteInvalido || origemInvalida) {
    res
      .status(403)
      .json({ mensagem: "Origem da requisição não permitida.", requestId: String(req.id) });
    return;
  }
  return next();
};

/** Dados financeiros nunca devem ficar em cache do navegador ou de proxies. */
export const semCache: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};

function limitador(janelaMs: number, limite: number, mensagem: string, apenasFalhas = false) {
  return rateLimit({
    windowMs: janelaMs,
    limit: limite,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: apenasFalhas,
    handler: (req, res) => {
      res.status(429).json({ mensagem: mensagem, requestId: String(req.id) });
    },
  });
}

/** Criados por instância do app, para que cada teste comece com contadores zerados. */
export function criarLimitadores() {
  return {
    geral: limitador(60_000, 300, "Muitas requisições. Aguarde um instante e tente novamente."),
    login: limitador(
      15 * 60_000,
      10,
      "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.",
      true,
    ),
  };
}
