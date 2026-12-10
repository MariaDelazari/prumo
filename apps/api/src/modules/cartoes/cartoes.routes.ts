import {
  cartaoSchema,
  filtroFaturasSchema,
  motivoSchema,
  pagamentoFaturaSchema,
} from "@prumo/shared";
import { Router } from "express";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import { umaVez } from "../idempotencia/idempotencia.service.ts";
import * as cartoes from "./cartoes.service.ts";
import * as faturas from "./faturas.service.ts";

export function cartoesRoutes(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await faturas.cartoesComSaldo());
  });

  router.post("/", async (req, res) => {
    const cartao = await cartoes.criar(cartaoSchema.parse(req.body));
    res.status(201).json(await faturas.comSaldo(cartao));
  });

  router.put("/:id", async (req, res) => {
    const cartao = await cartoes.atualizar(idDaRota(req), cartaoSchema.parse(req.body));
    res.json(await faturas.comSaldo(cartao));
  });

  router.delete("/:id", async (req, res) => {
    await cartoes.excluir(idDaRota(req));
    res.status(204).end();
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
