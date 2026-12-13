import {
  avatarSchema,
  capaSchema,
  codigo2faSchema,
  desativar2faSchema,
  esqueciSenhaSchema,
  loginSchema,
  recuperarSenhaSchema,
  perfilSchema,
  TAMANHO_MAXIMO_CAPA,
  TAMANHO_MAXIMO_FOTO,
  trocarSenhaSchema,
} from "@prumo/shared";
import express, { type Request, type RequestHandler, Router } from "express";
import { dataSource } from "../../database/data-source.ts";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as aparelhos from "./aparelhos.ts";
import * as authService from "./auth.service.ts";
import * as doisFatores from "./dois-fatores.ts";
import { autenticar, usuarioAtual } from "./autenticar.ts";
import { gravarCookieSessao, lerTokenSessao, limparCookieSessao } from "./cookie.ts";

/** A foto chega crua no corpo, como os anexos; o tipo é conferido pelo conteúdo. */
const corpoFoto = express.raw({ type: () => true, limit: TAMANHO_MAXIMO_FOTO });
const corpoCapa = express.raw({ type: () => true, limit: TAMANHO_MAXIMO_CAPA });

/** De onde vem o pedido de entrar ou sair (ainda sem sessão). */
const contextoLogin = (req: Request) => ({
  ip: req.ip ?? null,
  userAgent: req.get("user-agent") ?? null,
  requestId: req.id ? String(req.id).slice(0, 64) : null,
});

/** Mudanças de segurança da própria conta, para os logs. */
const evento = (req: Request, acao: string) =>
  auditoria.registrar(dataSource.manager, contextoDa(req), {
    entidade: "sessao",
    entidadeId: usuarioAtual(req).id,
    acao,
  });

export function authRoutes(
  limitadorLogin: RequestHandler,
  limitadorPorEmail: RequestHandler,
): Router {
  const router = Router();

  router.post("/login", limitadorLogin, limitadorPorEmail, async (req, res) => {
    const dados = loginSchema.parse(req.body);
    const resultado = await authService.login(dados, contextoLogin(req));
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
    if (token) await authService.logout(token, contextoLogin(req));
    limparCookieSessao(res);
    res.status(204).end();
  });

  router.post("/logout-todos", autenticar, async (req, res) => {
    await authService.logoutTodos(usuarioAtual(req).id);
    await evento(req, "sair_todos");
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

  router.put("/avatar", autenticar, async (req, res) => {
    const avatar = avatarSchema.parse(req.body);
    const usuario = await authService.definirAvatar(usuarioAtual(req).id, avatar);
    await evento(req, "mudar_avatar");
    res.json({ usuario });
  });

  router.put("/foto", autenticar, corpoFoto, async (req, res) => {
    const dados = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const usuario = await authService.definirFoto(usuarioAtual(req).id, dados);
    await evento(req, "mudar_avatar");
    res.json({ usuario });
  });

  // A foto de qualquer usuário, para quem está logado (aparece nas listas e nos logs).
  router.get("/fotos/:id", autenticar, async (req, res) => {
    const { dados, mime } = await authService.fotoDe(idDaRota(req));
    // O endereço muda a cada foto nova (?v=versão): pode guardar no cache sem medo.
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    res.type(mime).send(dados);
  });

  router.put("/capa", autenticar, async (req, res) => {
    const usuario = await authService.definirCapa(usuarioAtual(req).id, capaSchema.parse(req.body));
    await evento(req, "mudar_capa");
    res.json({ usuario });
  });

  router.put("/capa/imagem", autenticar, corpoCapa, async (req, res) => {
    const dados = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const usuario = await authService.definirCapaImagem(usuarioAtual(req).id, dados);
    await evento(req, "mudar_capa");
    res.json({ usuario });
  });

  router.get("/capas/:id", autenticar, async (req, res) => {
    const { dados, mime } = await authService.capaDe(idDaRota(req));
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    res.type(mime).send(dados);
  });

  router.get("/aparelhos", autenticar, async (req, res) => {
    res.json(await aparelhos.listar(usuarioAtual(req).id, req.sessaoId ?? ""));
  });

  router.delete("/aparelhos/:id", autenticar, async (req, res) => {
    await aparelhos.encerrar(usuarioAtual(req).id, req.sessaoId ?? "", idDaRota(req));
    await evento(req, "encerrar_aparelho");
    res.status(204).end();
  });

  router.post("/senha", autenticar, limitadorLogin, async (req, res) => {
    const { atual, nova } = trocarSenhaSchema.parse(req.body);
    await authService.trocarSenha(usuarioAtual(req).id, req.sessaoId ?? "", atual, nova);
    await evento(req, "trocar_senha");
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
    const codigosRecuperacao = await doisFatores.ativar(usuarioAtual(req).id, codigo);
    await evento(req, "ativar_2fa");
    res.json({ codigosRecuperacao });
  });

  router.post("/2fa/desativar", autenticar, limitadorLogin, async (req, res) => {
    const { senha, codigo } = desativar2faSchema.parse(req.body);
    await doisFatores.desativar(usuarioAtual(req).id, senha, codigo);
    await evento(req, "desativar_2fa");
    res.status(204).end();
  });

  return router;
}
