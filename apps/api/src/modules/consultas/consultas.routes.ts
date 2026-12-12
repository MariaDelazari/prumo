import { z } from "@prumo/shared";
import { Router } from "express";
import * as consultas from "./consultas.service.ts";

const digitos = (n: number, mensagem: string) =>
  z
    .string()
    .transform((t) => t.replace(/\D/g, ""))
    .refine((t) => t.length === n, mensagem);

/** Buscas que preenchem formulários: endereço pelo CEP e empresa pelo CNPJ. */
export function consultasRoutes(): Router {
  const router = Router();

  router.get("/cep/:cep", async (req, res) => {
    res.json(await consultas.cep(digitos(8, "CEP com 8 números.").parse(req.params.cep)));
  });

  router.get("/cnpj/:cnpj", async (req, res) => {
    res.json(await consultas.cnpj(digitos(14, "CNPJ com 14 números.").parse(req.params.cnpj)));
  });

  return router;
}
