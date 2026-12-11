import type { MigrationInterface, QueryRunner } from "typeorm";

export class EmprestimoPerdido1797010000000 implements MigrationInterface {
  name = "EmprestimoPerdido1797010000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "lancamentos" ADD "perdido_em" date`);
    await queryRunner.query(`ALTER TABLE "lancamentos" ADD "valor_perdido" bigint`);
    await queryRunner.query(`ALTER TABLE "lancamentos" ADD "motivo_perda" character varying(500)`);
    await queryRunner.query(
      `ALTER TABLE "lancamentos" ADD CONSTRAINT "ck_lancamentos_perda" CHECK (("perdido_em" IS NULL AND "valor_perdido" IS NULL AND "motivo_perda" IS NULL) OR ("perdido_em" IS NOT NULL AND "valor_perdido" >= 0 AND "motivo_perda" IS NOT NULL AND "natureza" = 'emprestimo_concedido'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "ck_lancamentos_perda"`);
    await queryRunner.query(`ALTER TABLE "lancamentos" DROP COLUMN "motivo_perda"`);
    await queryRunner.query(`ALTER TABLE "lancamentos" DROP COLUMN "valor_perdido"`);
    await queryRunner.query(`ALTER TABLE "lancamentos" DROP COLUMN "perdido_em"`);
  }
}
