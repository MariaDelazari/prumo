import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaMetas1796981798437 implements MigrationInterface {
    name = 'CriaMetas1796981798437'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "metas" ("id" uuid NOT NULL DEFAULT uuidv7(), "nome" character varying(80) NOT NULL, "valor_alvo" bigint NOT NULL, "prazo" date, "ativa" boolean NOT NULL DEFAULT true, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_metas_valor" CHECK ("valor_alvo" > 0), CONSTRAINT "PK_3a375a83dfcb41b974082b3b1ef" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "meta_movimentos" ("id" uuid NOT NULL DEFAULT uuidv7(), "meta_id" uuid NOT NULL, "tipo" character varying(10) NOT NULL, "valor" bigint NOT NULL, "data" date NOT NULL, "observacao" character varying(200), "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_meta_movimentos_valor" CHECK ("valor" > 0), CONSTRAINT "ck_meta_movimentos_tipo" CHECK ("tipo" IN ('aporte', 'retirada')), CONSTRAINT "PK_be0a2e1579bb989318fd5b6773e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_ae9aff9ffb7843c0bc200fd59e" ON "meta_movimentos"  ("meta_id") `);
        await queryRunner.query(`ALTER TABLE "meta_movimentos" ADD CONSTRAINT "FK_ae9aff9ffb7843c0bc200fd59ec" FOREIGN KEY ("meta_id") REFERENCES "metas"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "meta_movimentos" DROP CONSTRAINT "FK_ae9aff9ffb7843c0bc200fd59ec"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ae9aff9ffb7843c0bc200fd59e"`);
        await queryRunner.query(`DROP TABLE "meta_movimentos"`);
        await queryRunner.query(`DROP TABLE "metas"`);
    }

}
