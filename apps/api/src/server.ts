import { criarApp } from "./app.ts";
import { env } from "./config/env.ts";
import { dataSource } from "./database/data-source.ts";
import { logger } from "./shared/logger.ts";

async function iniciar() {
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

  const encerrar = (sinal: string) => {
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
