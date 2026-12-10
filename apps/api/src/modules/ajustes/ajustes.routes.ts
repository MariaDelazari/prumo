import { ajusteEdicaoSchema, ajusteSchema, filtroAjustesSchema, motivoSchema } from "@prumo/shared";
import { Router } from "express";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import { umaVez } from "../idempotencia/idempotencia.service.ts";
import * as ajustes from "./ajustes.service.ts";

export function ajustesRoutes(): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    res.json(await ajustes.listar(filtroAjustesSchema.parse(req.query)));
  });

  router.get("/:id", async (req, res) => {
    res.json(await ajustes.detalhar(idDaRota(req)));
  });

  router.post("/", async (req, res) => {
    const dados = ajusteSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 201,
      corpo: await ajustes.criar(m, contexto, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.put("/:id", async (req, res) => {
    const { justificativa } = ajusteEdicaoSchema.parse(req.body);
    res.json(await ajustes.atualizar(contextoDa(req), idDaRota(req), justificativa));
  });

  router.post("/:id/estornar", async (req, res) => {
    const id = idDaRota(req);
    const { motivo } = motivoSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 200,
      corpo: await ajustes.estornar(m, contexto, id, motivo),
    }));
    res.status(r.status).json(r.corpo);
  });

  return router;
}
