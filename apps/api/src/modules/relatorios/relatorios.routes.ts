import { periodoSchema } from "@prumo/shared";
import { Router } from "express";
import * as lancamentos from "../lancamentos/lancamentos.service.ts";

export function relatoriosRoutes(): Router {
  const router = Router();

  router.get("/mensal", async (req, res) => {
    const { de, ate } = periodoSchema.parse(req.query);
    res.json(await lancamentos.resumoPorMes(de, ate));
  });

  router.get("/categorias", async (req, res) => {
    const { de, ate } = periodoSchema.parse(req.query);
    res.json(await lancamentos.despesasPorCategoria(de, ate));
  });

  return router;
}
