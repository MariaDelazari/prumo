import type { MigrationInterface, QueryRunner } from "typeorm";

export class DoisFatores1797002845844 implements MigrationInterface {
    name = 'DoisFatores1797002845844'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "usuarios" ADD "totp_segredo" text`);
        await queryRunner.query(`ALTER TABLE "usuarios" ADD "totp_ativo" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "usuarios" ADD "totp_ultimo_passo" bigint`);
        await queryRunner.query(`ALTER TABLE "usuarios" ADD "codigos_recuperacao" jsonb NOT NULL DEFAULT '[]'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "codigos_recuperacao"`);
        await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "totp_ultimo_passo"`);
        await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "totp_ativo"`);
        await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "totp_segredo"`);
    }

}
