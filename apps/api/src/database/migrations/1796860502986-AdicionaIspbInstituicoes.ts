import type { MigrationInterface, QueryRunner } from "typeorm";

export class AdicionaIspbInstituicoes1796860502986 implements MigrationInterface {
    name = 'AdicionaIspbInstituicoes1796860502986'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "instituicoes" ADD "ispb" character(8)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "instituicoes" DROP COLUMN "ispb"`);
    }

}
