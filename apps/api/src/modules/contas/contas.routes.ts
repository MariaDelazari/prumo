import { contaSchema, dataSchema, z } from "@prumo/shared";
import { Router } from "express";
import { idDaRota } from "../../shared/http/params.ts";
import * as contas from "./contas.service.ts";

export function contasRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await contas.listar());
  });

  router.get("/:id/saldo", async (req, res) => {
    const id = idDaRota(req);
    const { data } = z.object({ data: dataSchema }).parse(req.query);
    res.json({ contaId: id, data, saldo: await contas.saldoEm(id, data) });
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await contas.criar(contaSchema.parse(req.body)));
  });

  router.put("/:id", async (req, res) => {
    res.json(await contas.atualizar(idDaRota(req), contaSchema.parse(req.body)));
  });

  router.delete("/:id", async (req, res) => {
    await contas.excluir(idDaRota(req));
    res.status(204).end();
  });

  return router;
}
