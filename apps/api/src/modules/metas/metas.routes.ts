import {
  compartilharMetaSchema,
  metaSchema,
  minhaParteSchema,
  movimentoMetaSchema,
} from "@prumo/shared";
import { Router } from "express";
import { idDaRota } from "../../shared/http/params.ts";
import * as metas from "./metas.service.ts";

export function metasRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await metas.listar());
  });

  router.get("/usuarios", async (_req, res) => {
    res.json(await metas.pessoasParaCompartilhar());
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await metas.criar(metaSchema.parse(req.body)));
  });

  router.put("/:id", async (req, res) => {
    res.json(await metas.atualizar(idDaRota(req), metaSchema.parse(req.body)));
  });

  router.delete("/:id", async (req, res) => {
    await metas.excluir(idDaRota(req));
    res.status(204).end();
  });

  router.put("/:id/participantes", async (req, res) => {
    const { usuarioIds } = compartilharMetaSchema.parse(req.body);
    res.json(await metas.compartilhar(idDaRota(req), usuarioIds));
  });

  router.put("/:id/minha-parte", async (req, res) => {
    const { valorAlvo } = minhaParteSchema.parse(req.body);
    res.json(await metas.definirMinhaParte(idDaRota(req), valorAlvo));
  });

  router.post("/:id/movimentos", async (req, res) => {
    res
      .status(201)
      .json(await metas.movimentar(idDaRota(req), movimentoMetaSchema.parse(req.body)));
  });

  router.delete("/movimentos/:id", async (req, res) => {
    res.json(await metas.excluirMovimento(idDaRota(req)));
  });

  return router;
}
