import { categoriaSchema } from "@prumo/shared";
import { Router } from "express";
import { idDaRota } from "../../shared/http/params.ts";
import * as categorias from "./categorias.service.ts";

export function categoriasRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await categorias.listar());
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await categorias.criar(categoriaSchema.parse(req.body)));
  });

  router.put("/:id", async (req, res) => {
    res.json(await categorias.atualizar(idDaRota(req), categoriaSchema.parse(req.body)));
  });

  router.delete("/:id", async (req, res) => {
    await categorias.excluir(idDaRota(req));
    res.status(204).end();
  });

  return router;
}
