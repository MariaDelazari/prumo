import type { MigrationInterface, QueryRunner } from "typeorm";

export class EnderecoPessoa1797110000000 implements MigrationInterface {
    name = 'EnderecoPessoa1797110000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "pessoas" ADD "endereco" jsonb`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "pessoas" DROP COLUMN "endereco"`);
    }

}
