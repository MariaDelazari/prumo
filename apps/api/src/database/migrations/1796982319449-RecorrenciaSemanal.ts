import type { MigrationInterface, QueryRunner } from "typeorm";

export class RecorrenciaSemanal1796982319449 implements MigrationInterface {
    name = 'RecorrenciaSemanal1796982319449'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "recorrencias" ADD "intervalo" smallint NOT NULL DEFAULT '1'`);
        // Feito à mão: o TypeORM não percebe a mudança de um CHECK que manteve o nome.
        await queryRunner.query(`ALTER TABLE "recorrencias" DROP CONSTRAINT "ck_recorrencias_frequencia"`);
        await queryRunner.query(`ALTER TABLE "recorrencias" ADD CONSTRAINT "ck_recorrencias_frequencia" CHECK ("frequencia" IN ('semanal', 'mensal', 'anual'))`);
        await queryRunner.query(`ALTER TABLE "recorrencias" DROP CONSTRAINT "ck_recorrencias_mes"`);
        await queryRunner.query(`ALTER TABLE "recorrencias" ADD CONSTRAINT "ck_recorrencias_mes" CHECK (("frequencia" = 'anual' AND "mes" BETWEEN 1 AND 12) OR ("frequencia" = 'mensal' AND "mes" IS NULL) OR ("frequencia" = 'semanal' AND "mes" IS NULL AND "dia" <= 7))`);
        await queryRunner.query(`ALTER TABLE "recorrencias" ADD CONSTRAINT "ck_recorrencias_intervalo" CHECK ("intervalo" BETWEEN 1 AND 12)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "recorrencias" DROP CONSTRAINT "ck_recorrencias_intervalo"`);
        await queryRunner.query(`ALTER TABLE "recorrencias" DROP CONSTRAINT "ck_recorrencias_frequencia"`);
        await queryRunner.query(`ALTER TABLE "recorrencias" ADD CONSTRAINT "ck_recorrencias_frequencia" CHECK ("frequencia" IN ('mensal', 'anual'))`);
        await queryRunner.query(`ALTER TABLE "recorrencias" DROP CONSTRAINT "ck_recorrencias_mes"`);
        await queryRunner.query(`ALTER TABLE "recorrencias" ADD CONSTRAINT "ck_recorrencias_mes" CHECK (("frequencia" = 'anual' AND "mes" BETWEEN 1 AND 12) OR ("frequencia" = 'mensal' AND "mes" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "recorrencias" DROP COLUMN "intervalo"`);
    }

}
