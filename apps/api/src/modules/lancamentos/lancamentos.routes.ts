import {
  baixaSchema,
  cancelamentoSchema,
  filtroAjustesSchema,
  filtroParcelasSchema,
  lancamentoEdicaoSchema,
  lancamentoSchema,
  motivoSchema,
  versaoSchema,
} from "@prumo/shared";
import { Router } from "express";
import { dataSource } from "../../database/data-source.ts";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import { umaVez } from "../idempotencia/idempotencia.service.ts";
import * as anexos from "../anexos/anexos.service.ts";
import * as lancamentos from "./lancamentos.service.ts";

export function lancamentosRoutes(): Router {
  const router = Router();

  router.get("/parcelas", async (req, res) => {
    res.json(await lancamentos.listarParcelas(filtroParcelasSchema.parse(req.query)));
  });

  router.get("/emprestimos", async (req, res) => {
    res.json(await lancamentos.listarEmprestimos(filtroAjustesSchema.parse(req.query)));
  });

  router.get("/:id", async (req, res) => {
    res.json(await lancamentos.detalhar(idDaRota(req)));
  });

  router.post("/", async (req, res) => {
    const dados = lancamentoSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 201,
      corpo: await lancamentos.criar(m, contexto, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.put("/:id", async (req, res) => {
    const dados = lancamentoEdicaoSchema.parse(req.body);
    res.json(await lancamentos.atualizar(contextoDa(req), idDaRota(req), dados));
  });

  // Excluir de vez (só o que nunca teve pagamento). Os arquivos dos anexos saem depois.
  router.delete("/:id", async (req, res) => {
    const contexto = contextoDa(req);
    const anexosApagados = await dataSource.transaction((m) =>
      lancamentos.excluir(m, contexto, idDaRota(req)),
    );
    await anexos.apagarArquivos(anexosApagados);
    res.status(204).end();
  });

  router.post("/:id/cancelar", async (req, res) => {
    const id = idDaRota(req);
    const dados = cancelamentoSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 200,
      corpo: await lancamentos.cancelar(m, contexto, id, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.post("/:id/perder", async (req, res) => {
    const id = idDaRota(req);
    const dados = cancelamentoSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 200,
      corpo: await lancamentos.darComoPerdido(m, contexto, id, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.post("/:id/desfazer-perda", async (req, res) => {
    const id = idDaRota(req);
    const dados = versaoSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 200,
      corpo: await lancamentos.desfazerPerda(m, contexto, id, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.post("/parcelas/:id/baixas", async (req, res) => {
    const id = idDaRota(req);
    const dados = baixaSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 201,
      corpo: await lancamentos.baixar(m, contexto, id, dados),
    }));
    res.status(r.status).json(r.corpo);
  });

  router.post("/baixas/:id/estornar", async (req, res) => {
    const id = idDaRota(req);
    const { motivo } = motivoSchema.parse(req.body);
    const contexto = contextoDa(req);
    const r = await umaVez(req, contexto, async (m) => ({
      status: 200,
      corpo: await lancamentos.estornar(m, contexto, id, motivo),
    }));
    res.status(r.status).json(r.corpo);
  });

  return router;
}
