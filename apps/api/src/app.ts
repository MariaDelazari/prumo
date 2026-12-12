import cookieParser from "cookie-parser";
import express, { Router } from "express";
import helmet from "helmet";
import { env } from "./config/env.ts";
import { dataSource } from "./database/data-source.ts";
import { ajustesRoutes } from "./modules/ajustes/ajustes.routes.ts";
import { anexosDoLancamentoRoutes, anexosRoutes } from "./modules/anexos/anexos.routes.ts";
import { avisosRoutes } from "./modules/avisos/avisos.routes.ts";
import { authRoutes } from "./modules/auth/auth.routes.ts";
import { autenticar } from "./modules/auth/autenticar.ts";
import { exigir } from "./modules/auth/permissoes.ts";
import { backupRoutes } from "./modules/backup/backup.routes.ts";
import { consultasRoutes } from "./modules/consultas/consultas.routes.ts";
import { historicoRoutes } from "./modules/historico/historico.routes.ts";
import { usuariosRoutes } from "./modules/usuarios/usuarios.routes.ts";
import { definirDono } from "./shared/dono.ts";
import { cartoesRoutes, faturasRoutes } from "./modules/cartoes/cartoes.routes.ts";
import { categoriasRoutes } from "./modules/categorias/categorias.routes.ts";
import { contasRoutes } from "./modules/contas/contas.routes.ts";
import { formasPagamentoRoutes } from "./modules/formas-pagamento/formas-pagamento.routes.ts";
import { instituicoesRoutes } from "./modules/instituicoes/instituicoes.routes.ts";
import { importacaoRoutes } from "./modules/importacao/importacao.routes.ts";
import { lancamentosRoutes } from "./modules/lancamentos/lancamentos.routes.ts";
import { exportacaoRoutes } from "./modules/exportacao/exportacao.routes.ts";
import { metasRoutes } from "./modules/metas/metas.routes.ts";
import { orcamentosRoutes } from "./modules/orcamentos/orcamentos.routes.ts";
import { pessoasRoutes } from "./modules/pessoas/pessoas.routes.ts";
import { relatoriosRoutes } from "./modules/relatorios/relatorios.routes.ts";
import { recorrenciasRoutes } from "./modules/recorrencias/recorrencias.routes.ts";
import { transferenciasRoutes } from "./modules/transferencias/transferencias.routes.ts";
import { errorHandler, rotaNaoEncontrada } from "./shared/http/error-handler.ts";
import { criarLimitadores, semCache, verificarOrigem } from "./shared/http/seguranca.ts";
import { httpLogger } from "./shared/logger.ts";

function trustProxy(valor: string): string | number {
  return /^\d+$/.test(valor) ? Number(valor) : valor;
}

export function criarApp() {
  const app = express();
  const limitadores = criarLimitadores();

  app.set("trust proxy", trustProxy(env.TRUST_PROXY));
  app.use(httpLogger);
  app.use(
    helmet({
      // A API só devolve JSON: nada pode ser carregado ou embutido a partir dela.
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    }),
  );

  const api = Router();
  api.use(semCache);

  api.get("/health", async (_req, res) => {
    try {
      await dataSource.query("SELECT 1");
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "indisponivel" });
    }
  });

  api.use(limitadores.geral);
  api.use(express.json({ limit: "100kb" }));
  api.use(cookieParser());
  api.use(verificarOrigem);

  api.use("/auth", authRoutes(limitadores.login));

  // Daqui para baixo, toda rota exige sessão válida e roda como o usuário logado:
  // cada um só enxerga os próprios dados. A área de cada rota segue o grupo de permissões.
  api.use(autenticar, definirDono);
  // Listas usadas pelas outras telas (ex.: as contas no lançamento) ficam livres para ler.
  const lista = (area: Parameters<typeof exigir>[0]) => exigir(area, { listasLivres: true });
  const lancamentos = exigir("lancamentos");
  api.use("/instituicoes", lista("instituicoes"), instituicoesRoutes());
  api.use("/contas", lista("contas"), contasRoutes());
  api.use("/formas-pagamento", lista("formas_pagamento"), formasPagamentoRoutes());
  api.use("/categorias", lista("categorias"), categoriasRoutes());
  api.use("/cartoes", lista("formas_pagamento"), cartoesRoutes());
  api.use("/pessoas", exigir("pessoas", { listasLivres: true }), pessoasRoutes());
  api.use("/lancamentos/:id/anexos", lancamentos, anexosDoLancamentoRoutes());
  api.use("/lancamentos", lancamentos, lancamentosRoutes());
  api.use("/anexos", lancamentos, anexosRoutes());
  api.use("/transferencias", lancamentos, transferenciasRoutes());
  api.use("/ajustes", lancamentos, ajustesRoutes());
  api.use("/recorrencias", lancamentos, recorrenciasRoutes());
  api.use("/faturas", lancamentos, faturasRoutes());
  api.use("/importacao", lancamentos, importacaoRoutes());
  api.use("/avisos", lancamentos, avisosRoutes());
  api.use("/relatorios", exigir("relatorios"), relatoriosRoutes());
  api.use("/exportacao", exigir("relatorios"), exportacaoRoutes());
  api.use("/orcamentos", exigir("orcamento"), orcamentosRoutes());
  api.use("/metas", exigir("metas"), metasRoutes());
  // Usuários e grupos têm permissões separadas (exigidas dentro das rotas).
  api.use("/usuarios", usuariosRoutes());
  // Cada um vê o que fez: sem área própria.
  api.use("/historico", historicoRoutes());
  // Buscas de CEP e CNPJ para preencher formulários (qualquer usuário logado).
  api.use("/consultas", consultasRoutes());
  // Backup dos próprios dados: cada um baixa e restaura o que é seu.
  api.use("/backup", backupRoutes());

  api.use(rotaNaoEncontrada);
  app.use("/api", api);
  app.use(rotaNaoEncontrada);
  app.use(errorHandler);

  return app;
}
