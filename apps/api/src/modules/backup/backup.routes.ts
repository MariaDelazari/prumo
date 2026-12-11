import express, { Router } from "express";
import { contextoDa } from "../../shared/http/contexto.ts";
import * as backup from "./backup.service.ts";

/** O arquivo chega cru no corpo, como nos anexos. */
const corpoArquivo = express.raw({ type: () => true, limit: "50mb" });

export function backupRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    const dados = await backup.gerar();
    const dia = dados.geradoEm.slice(0, 10);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="prumo-backup-${dia}.json"`);
    res.send(JSON.stringify(dados));
  });

  router.post("/restaurar", corpoArquivo, async (req, res) => {
    const conteudo = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    res.json(await backup.restaurar(contextoDa(req), conteudo));
  });

  return router;
}
