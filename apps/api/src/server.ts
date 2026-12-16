import { criarApp } from "./app.ts";
import { env } from "./config/env.ts";
import { dataSource } from "./database/data-source.ts";
import { gerarTodas } from "./modules/recorrencias/recorrencias.service.ts";
import { logger } from "./shared/logger.ts";

async function iniciar() {
  // Com o usuário só de dados configurado, a API roda com ele (as migrations usam o principal).
  if (env.DB_APP_USER) {
    dataSource.setOptions({ username: env.DB_APP_USER, password: env.DB_APP_PASSWORD ?? "" });
  }
  await dataSource.initialize();

  // Nunca roda com o schema desatualizado: as migrations são aplicadas pelo deploy, não aqui.
  if (await dataSource.showMigrations()) {
    logger.fatal(
      "Existem migrations pendentes. Rode `npm run migration:run` antes de iniciar a API.",
    );
    await dataSource.destroy();
    process.exit(1);
  }

  const servidor = criarApp().listen(env.PORT, env.HOST, () => {
    logger.info(`API do Prumo ouvindo em http://${env.HOST}:${env.PORT}`);
  });

  // Recorrências: completa as ocorrências ao ligar e a cada 6 horas (o dia pode virar).
  const gerarRecorrencias = () =>
    gerarTodas().then(
      (geradas) => geradas && logger.info({ geradas }, "Recorrências: ocorrências criadas"),
      (err: unknown) => logger.error({ err }, "Recorrências: falha ao gerar"),
    );
  void gerarRecorrencias();
  const agendador = setInterval(gerarRecorrencias, 6 * 60 * 60 * 1000);
  agendador.unref();

  const encerrar = (sinal: string) => {
    clearInterval(agendador);
    logger.info(`Recebido ${sinal}, encerrando...`);
    servidor.close(() => {
      void dataSource.destroy().finally(() => process.exit(0));
    });
    // Se algo travar, força a saída depois de 10 segundos.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.once("SIGTERM", () => encerrar("SIGTERM"));
  process.once("SIGINT", () => encerrar("SIGINT"));
}

iniciar().catch((err: unknown) => {
  logger.fatal({ err }, "Falha ao iniciar a API");
  process.exit(1);
});
