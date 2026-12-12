import { grupoSchema, usuarioEdicaoSchema, usuarioSchema } from "@prumo/shared";
import { Router } from "express";
import { usuarioAtual } from "../auth/autenticar.ts";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import { exigir } from "../auth/permissoes.ts";
import * as usuarios from "./usuarios.service.ts";

export function usuariosRoutes(): Router {
  const router = Router();
  const deUsuarios = exigir("usuarios");
  // A lista de grupos é livre para ler: o cadastro de usuário precisa dela para escolher.
  const deGrupos = exigir("grupos", { listasLivres: true });

  router.get("/", deUsuarios, async (_req, res) => {
    res.json(await usuarios.listar());
  });

  router.post("/", deUsuarios, async (req, res) => {
    const dados = usuarioSchema.parse(req.body);
    res.status(201).json(await usuarios.criar(usuarioAtual(req), contextoDa(req), dados));
  });

  router.put("/:id", deUsuarios, async (req, res) => {
    const dados = usuarioEdicaoSchema.parse(req.body);
    res.json(await usuarios.atualizar(usuarioAtual(req), contextoDa(req), idDaRota(req), dados));
  });

  router.get("/grupos", deGrupos, async (_req, res) => {
    res.json(await usuarios.listarGrupos());
  });

  router.post("/grupos", deGrupos, async (req, res) => {
    res.status(201).json(await usuarios.criarGrupo(contextoDa(req), grupoSchema.parse(req.body)));
  });

  router.put("/grupos/:id", deGrupos, async (req, res) => {
    const dados = grupoSchema.parse(req.body);
    res.json(await usuarios.atualizarGrupo(contextoDa(req), idDaRota(req), dados));
  });

  router.delete("/grupos/:id", deGrupos, async (req, res) => {
    await usuarios.excluirGrupo(contextoDa(req), idDaRota(req));
    res.status(204).end();
  });

  return router;
}
