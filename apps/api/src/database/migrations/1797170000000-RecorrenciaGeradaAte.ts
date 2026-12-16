import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Até onde cada recorrência já gerou lançamentos: excluir uma ocorrência não a faz voltar.
 * As recorrências que já existem começam com a data da última ocorrência criada.
 */
export class RecorrenciaGeradaAte1797170000000 implements MigrationInterface {
  name = "RecorrenciaGeradaAte1797170000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "recorrencias" ADD "gerada_ate" date`);
    await queryRunner.query(
      `UPDATE "recorrencias" r SET "gerada_ate" = (SELECT max(l."competencia_recorrencia") FROM "lancamentos" l WHERE l."recorrencia_id" = r."id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "recorrencias" DROP COLUMN "gerada_ate"`);
  }
}
