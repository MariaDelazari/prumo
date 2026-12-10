import { recorrenciaEdicaoSchema, recorrenciaSchema } from "@prumo/shared";
import { Router } from "express";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import { umaVez } from "../idempotencia/idempotencia.service.ts";
import * as recorrencias from "./recorrencias.service.ts";

export function recorrenciasRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await recorrencias.listar());
  });

  router.get("/:id", async (req, res) => {
    res.json(await recorrencias.detalhar(idDaRota(req)));
  });

  router.post("/", async (req, res) => {
    const dados = recorrenciaSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 201,
      corpo: await recorrencias.criar(m, contexto, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.put("/:id", async (req, res) => {
    const dados = recorrenciaEdicaoSchema.parse(req.body);
    res.json(await recorrencias.atualizar(contextoDa(req), idDaRota(req), dados));
  });

  return router;
}
