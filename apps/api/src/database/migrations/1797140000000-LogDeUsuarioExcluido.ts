import type { MigrationInterface, QueryRunner } from "typeorm";

/** Usuário excluído: os logs dele ficam, sem o autor (antes o banco impedia a exclusão). */
export class LogDeUsuarioExcluido1797140000000 implements MigrationInterface {
  name = "LogDeUsuarioExcluido1797140000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "auditoria" DROP CONSTRAINT "FK_e3351946be53c7cd3286ed4c49d"`,
    );
    await queryRunner.query(`ALTER TABLE "auditoria" ALTER COLUMN "usuario_id" DROP NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "auditoria" ADD CONSTRAINT "FK_e3351946be53c7cd3286ed4c49d" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "auditoria" DROP CONSTRAINT "FK_e3351946be53c7cd3286ed4c49d"`,
    );
    await queryRunner.query(`ALTER TABLE "auditoria" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "auditoria" ADD CONSTRAINT "FK_e3351946be53c7cd3286ed4c49d" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }
}
