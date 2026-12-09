/**
 * Executado uma vez antes de todos os testes: recria o schema do banco de teste
 * do zero e aplica todas as migrations. Assim, toda execução também testa as migrations.
 */
export async function setup() {
  const { dataSource } = await import("../database/data-source.ts");

  if (dataSource.options.database !== "prumo_test") {
    throw new Error("Os testes só podem rodar no banco prumo_test.");
  }

  try {
    await dataSource.initialize();
  } catch (erro) {
    throw new Error(
      "Não foi possível conectar ao banco de teste. Ele está no ar? (`npm run db:up`)",
      {
        cause: erro,
      },
    );
  }

  await dataSource.query("DROP SCHEMA public CASCADE");
  await dataSource.query("CREATE SCHEMA public");
  await dataSource.runMigrations();
  await dataSource.destroy();
}
