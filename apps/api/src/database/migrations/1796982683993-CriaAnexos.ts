import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaAnexos1796982683993 implements MigrationInterface {
    name = 'CriaAnexos1796982683993'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "anexos" ("id" uuid NOT NULL DEFAULT uuidv7(), "lancamento_id" uuid NOT NULL, "nome" character varying(200) NOT NULL, "mime" character varying(40) NOT NULL, "tamanho" integer NOT NULL, "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_da398d73b0fa1e7549520adc9f3" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_b8e3e6942a4d2526bc733f7aaf" ON "anexos"  ("lancamento_id") `);
        await queryRunner.query(`ALTER TABLE "anexos" ADD CONSTRAINT "FK_b8e3e6942a4d2526bc733f7aafd" FOREIGN KEY ("lancamento_id") REFERENCES "lancamentos"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "anexos" DROP CONSTRAINT "FK_b8e3e6942a4d2526bc733f7aafd"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b8e3e6942a4d2526bc733f7aaf"`);
        await queryRunner.query(`DROP TABLE "anexos"`);
    }

}
