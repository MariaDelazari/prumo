import { z } from "@prumo/shared";
import express, { Router } from "express";
import { contextoDa } from "../../shared/http/contexto.ts";
import { umaVez } from "../idempotencia/idempotencia.service.ts";
import * as importacao from "./importacao.service.ts";

/** O arquivo OFX chega cru no corpo (sem biblioteca de upload). */
const corpoArquivo = express.raw({ type: () => true, limit: "5mb" });

export function importacaoRoutes(): Router {
  const router = Router();

  router.post("/ofx", corpoArquivo, async (req, res) => {
    const { contaId } = z.object({ contaId: z.uuid() }).parse(req.query);
    const arquivo = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    res.json(await importacao.previsualizar(contaId, arquivo));
  });

  router.post("/confirmar", async (req, res) => {
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 200,
      corpo: await importacao.confirmar(m, contexto, req.body),
    }));
    res.status(r.status).json(r.corpo);
  });

  return router;
}
