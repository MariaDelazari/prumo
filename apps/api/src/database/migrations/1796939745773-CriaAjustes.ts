import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaAjustes1796939745773 implements MigrationInterface {
    name = 'CriaAjustes1796939745773'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD "justificativa" character varying(500)`);
        // Feito à mão: o TypeORM não percebe a mudança de um CHECK que manteve o nome.
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_origem"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa', 'transferencia', 'ajuste'))`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_vinculo"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_vinculo" CHECK (("origem" = 'baixa' AND "parcela_id" IS NOT NULL AND "transferencia_id" IS NULL) OR ("origem" = 'transferencia' AND "transferencia_id" IS NOT NULL AND "parcela_id" IS NULL) OR ("origem" = 'ajuste' AND "justificativa" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_origem"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa', 'transferencia'))`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_vinculo"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_vinculo" CHECK (("origem" = 'baixa' AND "parcela_id" IS NOT NULL AND "transferencia_id" IS NULL) OR ("origem" = 'transferencia' AND "transferencia_id" IS NOT NULL AND "parcela_id" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP COLUMN "justificativa"`);
    }

}
