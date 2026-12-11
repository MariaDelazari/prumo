import type { MigrationInterface, QueryRunner } from "typeorm";

export class PixPessoa1797060000000 implements MigrationInterface {
    name = 'PixPessoa1797060000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "pessoas" ADD "pix" jsonb`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "pessoas" DROP COLUMN "pix"`);
    }

}
