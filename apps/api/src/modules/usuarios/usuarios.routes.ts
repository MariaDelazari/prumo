import { grupoSchema, pode, usuarioEdicaoSchema, usuarioSchema, z } from "@prumo/shared";
import { type RequestHandler, Router } from "express";
import { AppError } from "../../shared/errors.ts";
import { usuarioAtual } from "../auth/autenticar.ts";
import { contextoDa } from "../../shared/http/contexto.ts";
import { idDaRota } from "../../shared/http/params.ts";
import { exigir } from "../auth/permissoes.ts";
import * as usuarios from "./usuarios.service.ts";

const moverParaSchema = z.object({ moverPara: z.uuid().nullish().default(null) });

export function usuariosRoutes(): Router {
  const router = Router();
  const deUsuarios = exigir("usuarios");
  const deGrupos = exigir("grupos");
  // A lista de grupos serve às telas de usuários (escolher o grupo) e de grupos; mais ninguém.
  const verGrupos: RequestHandler = (req, _res, next) => {
    const { permissoes } = usuarioAtual(req);
    if (pode(permissoes, "usuarios") || pode(permissoes, "grupos")) return next();
    throw new AppError("Seu grupo de permissões não tem acesso a Grupos de permissões.", 403);
  };

  router.get("/", deUsuarios, async (_req, res) => {
    res.json(await usuarios.listar());
  });

  router.post("/", deUsuarios, async (req, res) => {
    const dados = usuarioSchema.parse(req.body);
    res.status(201).json(await usuarios.criar(usuarioAtual(req), contextoDa(req), dados));
  });

  router.put("/:id", deUsuarios, async (req, res) => {
    const dados = usuarioEdicaoSchema.parse(req.body);
    res.json(await usuarios.atualizar(usuarioAtual(req), contextoDa(req), idDaRota(req), dados));
  });

  router.delete("/:id", deUsuarios, async (req, res) => {
    await usuarios.excluir(usuarioAtual(req), contextoDa(req), idDaRota(req));
    res.status(204).end();
  });

  router.get("/grupos", verGrupos, async (_req, res) => {
    res.json(await usuarios.listarGrupos());
  });

  router.post("/grupos", deGrupos, async (req, res) => {
    const dados = grupoSchema.parse(req.body);
    res.status(201).json(await usuarios.criarGrupo(usuarioAtual(req), contextoDa(req), dados));
  });

  router.put("/grupos/:id", deGrupos, async (req, res) => {
    const dados = grupoSchema.parse(req.body);
    res.json(
      await usuarios.atualizarGrupo(usuarioAtual(req), contextoDa(req), idDaRota(req), dados),
    );
  });

  router.delete("/grupos/:id", deGrupos, async (req, res) => {
    // Quem está no grupo vai para outro (?moverPara=id), escolhido na confirmação.
    const { moverPara } = moverParaSchema.parse(req.query);
    await usuarios.excluirGrupo(usuarioAtual(req), contextoDa(req), idDaRota(req), moverPara);
    res.status(204).end();
  });

  return router;
}
