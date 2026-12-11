import { Router } from "express";
import { usuarioAtual } from "../auth/autenticar.ts";
import * as avisos from "./avisos.service.ts";

export function avisosRoutes(): Router {
  const router = Router();
  router.get("/", async (req, res) => {
    res.json(await avisos.listar(usuarioAtual(req).permissoes));
  });
  return router;
}
