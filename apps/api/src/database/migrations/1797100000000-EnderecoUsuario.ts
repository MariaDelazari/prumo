import type { MigrationInterface, QueryRunner } from "typeorm";

export class EnderecoUsuario1797100000000 implements MigrationInterface {
    name = 'EnderecoUsuario1797100000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "usuarios" ADD "endereco" jsonb`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "endereco"`);
    }

}
