import { periodoSchema } from "@prumo/shared";
import { type Response, Router } from "express";
import * as exportacao from "./exportacao.service.ts";

function enviarCsv(res: Response, nome: string, conteudo: string) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${nome}"`);
  res.send(conteudo);
}

export function exportacaoRoutes(): Router {
  const router = Router();

  router.get("/parcelas.csv", async (req, res) => {
    const { de, ate } = periodoSchema.parse(req.query);
    enviarCsv(res, `prumo-parcelas-${de}-a-${ate}.csv`, await exportacao.parcelas(de, ate));
  });

  router.get("/extrato.csv", async (req, res) => {
    const { de, ate } = periodoSchema.parse(req.query);
    enviarCsv(res, `prumo-extrato-${de}-a-${ate}.csv`, await exportacao.extrato(de, ate));
  });

  return router;
}
