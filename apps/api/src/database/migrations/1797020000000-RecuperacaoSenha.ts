import type { MigrationInterface, QueryRunner } from "typeorm";

export class RecuperacaoSenha1797020000000 implements MigrationInterface {
  name = "RecuperacaoSenha1797020000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "recuperacao_hash" character varying(64)`);
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "recuperacao_expira_em" TIMESTAMP WITH TIME ZONE`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "recuperacao_expira_em"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "recuperacao_hash"`);
  }
}
