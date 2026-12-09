import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaInstituicoes1796857996573 implements MigrationInterface {
    name = 'CriaInstituicoes1796857996573'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "instituicoes" ("id" uuid NOT NULL DEFAULT uuidv7(), "nome" character varying(100) NOT NULL, "ativa" boolean NOT NULL DEFAULT true, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4d6f7be02c9863c6e6ca10a9246" PRIMARY KEY ("id"))`);
        // Escrito à mão: o TypeORM não gera índices sobre expressões.
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_instituicoes_nome" ON "instituicoes" (lower("nome"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "instituicoes"`);
    }

}
