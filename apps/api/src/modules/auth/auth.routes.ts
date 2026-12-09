import { loginSchema } from "@prumo/shared";
import { type RequestHandler, Router } from "express";
import * as authService from "./auth.service.ts";
import { autenticar, usuarioAtual } from "./autenticar.ts";
import { gravarCookieSessao, lerTokenSessao, limparCookieSessao } from "./cookie.ts";

export function authRoutes(limitadorLogin: RequestHandler): Router {
  const router = Router();

  router.post("/login", limitadorLogin, async (req, res) => {
    const dados = loginSchema.parse(req.body);
    const { token, expiraEm, usuario } = await authService.login(dados, {
      ip: req.ip ?? null,
      userAgent: req.get("user-agent") ?? null,
    });
    gravarCookieSessao(res, token, expiraEm);
    res.json({ usuario });
  });

  // Sem exigir sessão válida: sair sempre funciona e sempre limpa o cookie.
  router.post("/logout", async (req, res) => {
    const token = lerTokenSessao(req);
    if (token) await authService.logout(token);
    limparCookieSessao(res);
    res.status(204).end();
  });

  router.post("/logout-todos", autenticar, async (req, res) => {
    await authService.logoutTodos(usuarioAtual(req).id);
    limparCookieSessao(res);
    res.status(204).end();
  });

  router.get("/sessao", autenticar, (req, res) => {
    res.json({ usuario: usuarioAtual(req) });
  });

  return router;
}
