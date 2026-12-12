import type { MigrationInterface, QueryRunner } from "typeorm";

/** Capa do perfil: um fundo pronto ou uma imagem, atrás da foto. */
export class CapaDoPerfil1797160000000 implements MigrationInterface {
  name = "CapaDoPerfil1797160000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "capa" jsonb`);
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "capa_imagem" bytea`);
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "capa_mime" character varying(20)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "capa_mime"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "capa_imagem"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "capa"`);
  }
}
