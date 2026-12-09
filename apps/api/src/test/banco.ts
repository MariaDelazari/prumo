import { afterAll, beforeAll, beforeEach } from "vitest";
import { dataSource } from "../database/data-source.ts";

/** Conecta ao banco de teste e limpa todas as tabelas antes de cada teste. */
export function usarBancoDeTeste(): void {
  beforeAll(async () => {
    if (!dataSource.isInitialized) await dataSource.initialize();
  });

  beforeEach(async () => {
    const tabelas = dataSource.entityMetadatas.map((meta) => `"${meta.tableName}"`).join(", ");
    // Exceção segura à regra de SQL: os nomes vêm das entidades, nunca de entrada externa.
    // eslint-disable-next-line no-restricted-syntax
    await dataSource.query(`TRUNCATE ${tabelas} CASCADE`);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });
}
