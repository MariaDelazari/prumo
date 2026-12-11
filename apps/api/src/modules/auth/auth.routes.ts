import {
  codigo2faSchema,
  desativar2faSchema,
  esqueciSenhaSchema,
  loginSchema,
  recuperarSenhaSchema,
  perfilSchema,
  trocarSenhaSchema,
} from "@prumo/shared";
import { type RequestHandler, Router } from "express";
import { idDaRota } from "../../shared/http/params.ts";
import * as aparelhos from "./aparelhos.ts";
import * as authService from "./auth.service.ts";
import * as doisFatores from "./dois-fatores.ts";
import { autenticar, usuarioAtual } from "./autenticar.ts";
import { gravarCookieSessao, lerTokenSessao, limparCookieSessao } from "./cookie.ts";

export function authRoutes(limitadorLogin: RequestHandler): Router {
  const router = Router();

  router.post("/login", limitadorLogin, async (req, res) => {
    const dados = loginSchema.parse(req.body);
    const resultado = await authService.login(dados, {
      ip: req.ip ?? null,
      userAgent: req.get("user-agent") ?? null,
    });
    // Senha certa com 2FA ativo: ainda sem sessão, a tela pede o código.
    if (resultado.tipo === "codigo") {
      res.json({ precisaCodigo: true });
      return;
    }
    gravarCookieSessao(res, resultado.token, resultado.expiraEm);
    res.json({ usuario: resultado.usuario });
  });

  router.post("/esqueci-senha", limitadorLogin, async (req, res) => {
    const { email } = esqueciSenhaSchema.parse(req.body);
    await authService.pedirRecuperacao(email);
    res.status(204).end();
  });

  router.post("/recuperar-senha", limitadorLogin, async (req, res) => {
    const { token, senha } = recuperarSenhaSchema.parse(req.body);
    await authService.recuperarSenha(token, senha);
    res.status(204).end();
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

  router.put("/perfil", autenticar, limitadorLogin, async (req, res) => {
    const dados = perfilSchema.parse(req.body);
    res.json({ usuario: await authService.atualizarPerfil(usuarioAtual(req).id, dados) });
  });

  router.get("/aparelhos", autenticar, async (req, res) => {
    res.json(await aparelhos.listar(usuarioAtual(req).id, req.sessaoId ?? ""));
  });

  router.delete("/aparelhos/:id", autenticar, async (req, res) => {
    await aparelhos.encerrar(usuarioAtual(req).id, req.sessaoId ?? "", idDaRota(req));
    res.status(204).end();
  });

  router.post("/senha", autenticar, limitadorLogin, async (req, res) => {
    const { atual, nova } = trocarSenhaSchema.parse(req.body);
    await authService.trocarSenha(usuarioAtual(req).id, req.sessaoId ?? "", atual, nova);
    res.status(204).end();
  });

  router.get("/2fa", autenticar, async (req, res) => {
    res.json(await doisFatores.situacao(usuarioAtual(req).id));
  });

  router.post("/2fa/iniciar", autenticar, async (req, res) => {
    res.json(await doisFatores.iniciar(usuarioAtual(req).id));
  });

  router.post("/2fa/ativar", autenticar, limitadorLogin, async (req, res) => {
    const { codigo } = codigo2faSchema.parse(req.body);
    res.json({ codigosRecuperacao: await doisFatores.ativar(usuarioAtual(req).id, codigo) });
  });

  router.post("/2fa/desativar", autenticar, limitadorLogin, async (req, res) => {
    const { senha, codigo } = desativar2faSchema.parse(req.body);
    await doisFatores.desativar(usuarioAtual(req).id, senha, codigo);
    res.status(204).end();
  });

  return router;
}
