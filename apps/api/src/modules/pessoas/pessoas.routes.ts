import { pessoaSchema } from "@prumo/shared";
import { Router } from "express";
import { idDaRota } from "../../shared/http/params.ts";
import * as pessoas from "./pessoas.service.ts";

export function pessoasRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await pessoas.listar());
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await pessoas.criar(pessoaSchema.parse(req.body)));
  });

  router.put("/:id", async (req, res) => {
    res.json(await pessoas.atualizar(idDaRota(req), pessoaSchema.parse(req.body)));
  });

  router.delete("/:id", async (req, res) => {
    await pessoas.excluir(idDaRota(req));
    res.status(204).end();
  });

  return router;
}
