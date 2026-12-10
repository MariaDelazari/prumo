import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaTransferencias1796938946459 implements MigrationInterface {
    name = 'CriaTransferencias1796938946459'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_baixa"`);
        // Feito à mão: o TypeORM não percebe a mudança de um CHECK que manteve o nome.
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_origem"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa', 'transferencia'))`);
        await queryRunner.query(`CREATE TABLE "transferencias" ("id" uuid NOT NULL DEFAULT uuidv7(), "conta_origem_id" uuid NOT NULL, "conta_destino_id" uuid NOT NULL, "data" date NOT NULL, "valor" bigint NOT NULL, "descricao" character varying(150), "anulada_em" TIMESTAMP WITH TIME ZONE, "motivo_anulacao" character varying(500), "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_transferencias_anulacao" CHECK (("anulada_em" IS NULL) = ("motivo_anulacao" IS NULL)), CONSTRAINT "ck_transferencias_valor" CHECK ("valor" > 0), CONSTRAINT "ck_transferencias_contas" CHECK ("conta_origem_id" <> "conta_destino_id"), CONSTRAINT "PK_68d981495936b6bdcfe66cf9047" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_0084e064d7a052126c0d8bad29" ON "transferencias"  ("conta_origem_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_7174afb181057166f4f2692fe9" ON "transferencias"  ("conta_destino_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_f2898be72a378e359a95955604" ON "transferencias"  ("data") `);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD "transferencia_id" uuid`);
        await queryRunner.query(`CREATE INDEX "IDX_5580bc21041c306d2345bbfcb7" ON "movimentacoes"  ("transferencia_id") `);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_vinculo" CHECK (("origem" = 'baixa' AND "parcela_id" IS NOT NULL AND "transferencia_id" IS NULL) OR ("origem" = 'transferencia' AND "transferencia_id" IS NOT NULL AND "parcela_id" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "transferencias" ADD CONSTRAINT "FK_0084e064d7a052126c0d8bad296" FOREIGN KEY ("conta_origem_id") REFERENCES "contas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "transferencias" ADD CONSTRAINT "FK_7174afb181057166f4f2692fe9d" FOREIGN KEY ("conta_destino_id") REFERENCES "contas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "FK_5580bc21041c306d2345bbfcb76" FOREIGN KEY ("transferencia_id") REFERENCES "transferencias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "FK_5580bc21041c306d2345bbfcb76"`);
        await queryRunner.query(`ALTER TABLE "transferencias" DROP CONSTRAINT "FK_7174afb181057166f4f2692fe9d"`);
        await queryRunner.query(`ALTER TABLE "transferencias" DROP CONSTRAINT "FK_0084e064d7a052126c0d8bad296"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_vinculo"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5580bc21041c306d2345bbfcb7"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP COLUMN "transferencia_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f2898be72a378e359a95955604"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_7174afb181057166f4f2692fe9"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_0084e064d7a052126c0d8bad29"`);
        await queryRunner.query(`DROP TABLE "transferencias"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_baixa" CHECK ((((origem)::text <> 'baixa'::text) OR (parcela_id IS NOT NULL)))`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_origem"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa'))`);
    }

}
