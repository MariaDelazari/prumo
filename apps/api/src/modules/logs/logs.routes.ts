import { filtroLogsSchema } from "@prumo/shared";
import { Router } from "express";
import { idDaRota } from "../../shared/http/params.ts";
import * as logs from "./logs.service.ts";

/** Configurações › Logs: quem fez o quê, quando e de onde (exige a permissão "logs"). */
export function logsRoutes(): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    res.json(await logs.listar(filtroLogsSchema.parse(req.query)));
  });

  router.get("/:id", async (req, res) => {
    res.json(await logs.detalhe(idDaRota(req)));
  });

  return router;
}
