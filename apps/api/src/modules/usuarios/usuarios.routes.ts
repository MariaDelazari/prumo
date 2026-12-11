import { grupoSchema, usuarioEdicaoSchema, usuarioSchema } from "@prumo/shared";
import { Router } from "express";
import { usuarioAtual } from "../auth/autenticar.ts";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import * as usuarios from "./usuarios.service.ts";

export function usuariosRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await usuarios.listar());
  });

  router.post("/", async (req, res) => {
    const dados = usuarioSchema.parse(req.body);
    res.status(201).json(await usuarios.criar(usuarioAtual(req), contextoDa(req), dados));
  });

  router.put("/:id", async (req, res) => {
    const dados = usuarioEdicaoSchema.parse(req.body);
    res.json(await usuarios.atualizar(usuarioAtual(req), contextoDa(req), idDaRota(req), dados));
  });

  router.get("/grupos", async (_req, res) => {
    res.json(await usuarios.listarGrupos());
  });

  router.post("/grupos", async (req, res) => {
    res.status(201).json(await usuarios.criarGrupo(contextoDa(req), grupoSchema.parse(req.body)));
  });

  router.put("/grupos/:id", async (req, res) => {
    const dados = grupoSchema.parse(req.body);
    res.json(await usuarios.atualizarGrupo(contextoDa(req), idDaRota(req), dados));
  });

  router.delete("/grupos/:id", async (req, res) => {
    await usuarios.excluirGrupo(contextoDa(req), idDaRota(req));
    res.status(204).end();
  });

  return router;
}
