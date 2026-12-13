import { TAMANHO_MAXIMO_ANEXO } from "@prumo/shared";
import express, { Router } from "express";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import * as anexos from "./anexos.service.ts";

/** O arquivo chega cru no corpo (sem biblioteca de upload); o tipo é conferido pelo conteúdo. */
const corpoArquivo = express.raw({ type: () => true, limit: TAMANHO_MAXIMO_ANEXO });

/** O nome vem codificado no cabeçalho; mal codificado, vale o nome padrão (o arquivo não é recusado). */
function nomeDoCabecalho(valor: string | undefined): string {
  try {
    return decodeURIComponent(valor ?? "anexo");
  } catch {
    return "anexo";
  }
}

/** Rotas dentro de /lancamentos/:id/anexos. */
export function anexosDoLancamentoRoutes(): Router {
  const router = Router({ mergeParams: true });

  router.get("/", async (req, res) => {
    res.json(await anexos.doLancamento(idDaRota(req)));
  });

  router.post("/", corpoArquivo, async (req, res) => {
    const nome = nomeDoCabecalho(req.get("X-Nome-Arquivo"));
    const dados = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    res.status(201).json(await anexos.enviar(contextoDa(req), idDaRota(req), nome, dados));
  });

  return router;
}

/** Rotas de /anexos/:id. */
export function anexosRoutes(): Router {
  const router = Router();

  router.get("/:id", async (req, res) => {
    const { anexo, dados } = await anexos.abrir(idDaRota(req));
    res.setHeader("Content-Type", anexo.mime);
    res.setHeader(
      "Content-Disposition",
      `inline; filename*=UTF-8''${encodeURIComponent(anexo.nome)}`,
    );
    res.send(dados);
  });

  router.delete("/:id", async (req, res) => {
    await anexos.excluir(contextoDa(req), idDaRota(req));
    res.status(204).end();
  });

  return router;
}
