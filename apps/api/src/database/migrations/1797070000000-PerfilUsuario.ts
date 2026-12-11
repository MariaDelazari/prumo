import type { MigrationInterface, QueryRunner } from "typeorm";

export class PerfilUsuario1797070000000 implements MigrationInterface {
    name = 'PerfilUsuario1797070000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "usuarios" ADD "apelido" character varying(40)`);
        await queryRunner.query(`ALTER TABLE "usuarios" ADD "telefone" character varying(11)`);
        await queryRunner.query(`ALTER TABLE "usuarios" ADD "nascimento" date`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "nascimento"`);
        await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "telefone"`);
        await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "apelido"`);
    }

}
