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

  // Daqui para baixo, toda rota exige sessão válida.
  api.use(autenticar);
  api.use("/instituicoes", instituicoesRoutes());
  api.use("/contas", contasRoutes());
  api.use("/formas-pagamento", formasPagamentoRoutes());
  api.use("/categorias", categoriasRoutes());
  api.use("/pessoas", pessoasRoutes());
  api.use("/lancamentos/:id/anexos", anexosDoLancamentoRoutes());
  api.use("/lancamentos", lancamentosRoutes());
  api.use("/anexos", anexosRoutes());
  api.use("/transferencias", transferenciasRoutes());
  api.use("/ajustes", ajustesRoutes());
  api.use("/recorrencias", recorrenciasRoutes());
  api.use("/cartoes", cartoesRoutes());
  api.use("/faturas", faturasRoutes());
  api.use("/relatorios", relatoriosRoutes());
  api.use("/orcamentos", orcamentosRoutes());
  api.use("/metas", metasRoutes());
  api.use("/exportacao", exportacaoRoutes());
  api.use("/importacao", importacaoRoutes());
  api.use("/avisos", avisosRoutes());

  api.use(rotaNaoEncontrada);
  app.use("/api", api);
  app.use(rotaNaoEncontrada);
  app.use(errorHandler);

  return app;
}
