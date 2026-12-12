import { filtroHistoricoSchema } from "@prumo/shared";
import { Router } from "express";
import * as historico from "./historico.service.ts";

export function historicoRoutes(): Router {
  const router = Router();
  router.get("/", async (req, res) => {
    const filtro = filtroHistoricoSchema.parse(req.query);
    res.json(await historico.listar(filtro));
  });
  return router;
}
