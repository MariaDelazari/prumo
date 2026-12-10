import {
  filtroTransferenciasSchema,
  motivoSchema,
  transferenciaEdicaoSchema,
  transferenciaSchema,
} from "@prumo/shared";
import { Router } from "express";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import { umaVez } from "../idempotencia/idempotencia.service.ts";
import * as transferencias from "./transferencias.service.ts";

export function transferenciasRoutes(): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    res.json(await transferencias.listar(filtroTransferenciasSchema.parse(req.query)));
  });

  router.get("/:id", async (req, res) => {
    res.json(await transferencias.detalhar(idDaRota(req)));
  });

  router.post("/", async (req, res) => {
    const dados = transferenciaSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 201,
      corpo: await transferencias.criar(m, contexto, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.put("/:id", async (req, res) => {
    const { descricao } = transferenciaEdicaoSchema.parse(req.body);
    res.json(await transferencias.atualizar(contextoDa(req), idDaRota(req), descricao));
  });

  router.post("/:id/estornar", async (req, res) => {
    const id = idDaRota(req);
    const { motivo } = motivoSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 200,
      corpo: await transferencias.estornar(m, contexto, id, motivo),
    }));
    res.status(r.status).json(r.corpo);
  });

  return router;
}
