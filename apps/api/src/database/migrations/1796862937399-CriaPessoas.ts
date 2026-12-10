import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaPessoas1796862937399 implements MigrationInterface {
    name = 'CriaPessoas1796862937399'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "pessoas" ("id" uuid NOT NULL DEFAULT uuidv7(), "tipo" character varying(10) NOT NULL, "nome" character varying(150) NOT NULL, "documento" character varying(14), "relacionamentos" character varying(20) array NOT NULL, "telefone" character varying(11), "email" character varying(254), "observacao" character varying(1000), "ativa" boolean NOT NULL DEFAULT true, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_pessoas_relacionamentos" CHECK (cardinality("relacionamentos") > 0 AND "relacionamentos" <@ ARRAY['fornecedor', 'cliente', 'devedor', 'credor', 'fonte_renda', 'outro']::varchar[]), CONSTRAINT "ck_pessoas_tipo" CHECK ("tipo" IN ('fisica', 'juridica')), CONSTRAINT "PK_fa8104cfc91dc207880a73a1acd" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_pessoas_documento" ON "pessoas"  ("documento") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_pessoas_documento"`);
        await queryRunner.query(`DROP TABLE "pessoas"`);
    }

}
