import type { MigrationInterface, QueryRunner } from "typeorm";

/** Foto, ícone ou iniciais no perfil de cada usuário. */
export class AvatarUsuario1797130000000 implements MigrationInterface {
  name = "AvatarUsuario1797130000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "avatar" jsonb`);
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "foto" bytea`);
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "foto_mime" character varying(20)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "foto_mime"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "foto"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "avatar"`);
  }
}
