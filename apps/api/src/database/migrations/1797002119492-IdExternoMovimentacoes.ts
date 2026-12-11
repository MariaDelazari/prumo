import type { MigrationInterface, QueryRunner } from "typeorm";

export class IdExternoMovimentacoes1797002119492 implements MigrationInterface {
    name = 'IdExternoMovimentacoes1797002119492'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD "id_externo" character varying(255)`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_movimentacoes_id_externo" ON "movimentacoes"  ("conta_id", "id_externo") WHERE "id_externo" IS NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_movimentacoes_id_externo"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP COLUMN "id_externo"`);
    }

}
