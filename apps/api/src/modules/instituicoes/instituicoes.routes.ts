import { instituicaoSchema } from "@prumo/shared";
import { Router } from "express";
import { idDaRota } from "../../shared/http/params.ts";
import * as instituicoes from "./instituicoes.service.ts";

export function instituicoesRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await instituicoes.listar());
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await instituicoes.criar(instituicaoSchema.parse(req.body)));
  });

  router.put("/:id", async (req, res) => {
    res.json(await instituicoes.atualizar(idDaRota(req), instituicaoSchema.parse(req.body)));
  });

  router.delete("/:id", async (req, res) => {
    await instituicoes.excluir(idDaRota(req));
    res.status(204).end();
  });

  return router;
}
