import { filtroFaturasSchema, motivoSchema, pagamentoFaturaSchema } from "@prumo/shared";
import { Router } from "express";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import { umaVez } from "../idempotencia/idempotencia.service.ts";
import * as faturas from "./faturas.service.ts";

/** Cartões são cadastrados em Formas de pagamento; aqui, só a lista com o limite disponível. */
export function cartoesRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await faturas.cartoesComSaldo());
  });

  return router;
}

export function faturasRoutes(): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    res.json(await faturas.listar(filtroFaturasSchema.parse(req.query)));
  });

  router.get("/:id", async (req, res) => {
    res.json(await faturas.detalhar(idDaRota(req)));
  });

  router.post("/:id/pagamentos", async (req, res) => {
    const id = idDaRota(req);
    const dados = pagamentoFaturaSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 201,
      corpo: await faturas.pagar(m, contexto, id, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.post("/pagamentos/:id/estornar", async (req, res) => {
    const id = idDaRota(req);
    const { motivo } = motivoSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 200,
      corpo: await faturas.estornarPagamento(m, contexto, id, motivo),
    }));
    res.status(r.status).json(r.corpo);
  });

  return router;
}
