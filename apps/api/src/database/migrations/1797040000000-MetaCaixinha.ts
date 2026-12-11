import type { MigrationInterface, QueryRunner } from "typeorm";

export class MetaCaixinha1797040000000 implements MigrationInterface {
    name = 'MetaCaixinha1797040000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "metas" ADD "icone" character varying(20) NOT NULL DEFAULT 'dinheiro'`);
        await queryRunner.query(`ALTER TABLE "metas" ADD "cor" character varying(20) NOT NULL DEFAULT 'verde'`);
        await queryRunner.query(`ALTER TABLE "metas" ADD "motivo" character varying(200)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "metas" DROP COLUMN "motivo"`);
        await queryRunner.query(`ALTER TABLE "metas" DROP COLUMN "cor"`);
        await queryRunner.query(`ALTER TABLE "metas" DROP COLUMN "icone"`);
    }

}
