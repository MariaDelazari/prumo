import { Router } from "express";
import * as avisos from "./avisos.service.ts";

export function avisosRoutes(): Router {
  const router = Router();
  router.get("/", async (_req, res) => {
    res.json(await avisos.listar());
  });
  return router;
}
