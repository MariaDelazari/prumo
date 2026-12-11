import { mesSchema, orcamentoSchema } from "@prumo/shared";
import { Router } from "express";
import * as orcamentos from "./orcamentos.service.ts";

export function orcamentosRoutes(): Router {
  const router = Router();

  router.get("/:mes", async (req, res) => {
    res.json(await orcamentos.doMes(mesSchema.parse(req.params.mes)));
  });

  router.put("/:mes", async (req, res) => {
    const mes = mesSchema.parse(req.params.mes);
    res.json(await orcamentos.salvar(mes, orcamentoSchema.parse(req.body)));
  });

  return router;
}
