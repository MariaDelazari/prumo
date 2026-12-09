import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaAutenticacao1796857166496 implements MigrationInterface {
    name = 'CriaAutenticacao1796857166496'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "usuarios" ("id" uuid NOT NULL DEFAULT uuidv7(), "email" character varying(254) NOT NULL, "senha_hash" text NOT NULL, "ativo" boolean NOT NULL DEFAULT true, "tentativas_falhas" integer NOT NULL DEFAULT '0', "bloqueado_ate" TIMESTAMP WITH TIME ZONE, "senha_alterada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_446adfc18b35418aac32ae0b7b5" UNIQUE ("email"), CONSTRAINT "PK_d7281c63c176e152e4c531594a8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "sessoes" ("id" uuid NOT NULL DEFAULT uuidv7(), "usuario_id" uuid NOT NULL, "token_hash" character(64) NOT NULL, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "ultimo_uso_em" TIMESTAMP WITH TIME ZONE NOT NULL, "expira_em" TIMESTAMP WITH TIME ZONE NOT NULL, "ip" character varying(64), "user_agent" character varying(500), CONSTRAINT "UQ_fc740511f36041034ed56eb6a4f" UNIQUE ("token_hash"), CONSTRAINT "PK_c2a5880f0d471e675eacc8e5714" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_61dbcb4cfdf4aaca8067f36812" ON "sessoes"  ("usuario_id") `);
        await queryRunner.query(`ALTER TABLE "sessoes" ADD CONSTRAINT "FK_61dbcb4cfdf4aaca8067f368128" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "sessoes" DROP CONSTRAINT "FK_61dbcb4cfdf4aaca8067f368128"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_61dbcb4cfdf4aaca8067f36812"`);
        await queryRunner.query(`DROP TABLE "sessoes"`);
        await queryRunner.query(`DROP TABLE "usuarios"`);
    }

}
