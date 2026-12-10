import { formaPagamentoSchema } from "@prumo/shared";
import { Router } from "express";
import { idDaRota } from "../../shared/http/params.ts";
import * as formas from "./formas-pagamento.service.ts";

export function formasPagamentoRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await formas.listar());
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await formas.criar(formaPagamentoSchema.parse(req.body)));
  });

  router.put("/:id", async (req, res) => {
    res.json(await formas.atualizar(idDaRota(req), formaPagamentoSchema.parse(req.body)));
  });

  router.delete("/:id", async (req, res) => {
    await formas.excluir(idDaRota(req));
    res.status(204).end();
  });

  return router;
}
