import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaRecorrencias1796940390368 implements MigrationInterface {
    name = 'CriaRecorrencias1796940390368'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "recorrencias" ("id" uuid NOT NULL DEFAULT uuidv7(), "natureza" character varying(10) NOT NULL, "descricao" character varying(150) NOT NULL, "categoria_id" uuid NOT NULL, "pessoa_id" uuid, "classificacao" character varying(10) NOT NULL, "observacao" character varying(1000), "valor" bigint NOT NULL, "frequencia" character varying(10) NOT NULL, "dia" smallint NOT NULL, "mes" smallint, "inicio" date NOT NULL, "fim" date, "ativa" boolean NOT NULL DEFAULT true, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_recorrencias_periodo" CHECK ("fim" IS NULL OR "fim" >= "inicio"), CONSTRAINT "ck_recorrencias_mes" CHECK (("frequencia" = 'anual' AND "mes" BETWEEN 1 AND 12) OR ("frequencia" = 'mensal' AND "mes" IS NULL)), CONSTRAINT "ck_recorrencias_dia" CHECK ("dia" BETWEEN 1 AND 31), CONSTRAINT "ck_recorrencias_valor" CHECK ("valor" > 0), CONSTRAINT "ck_recorrencias_frequencia" CHECK ("frequencia" IN ('mensal', 'anual')), CONSTRAINT "ck_recorrencias_classificacao" CHECK ("classificacao" IN ('fixa', 'variavel')), CONSTRAINT "ck_recorrencias_natureza" CHECK ("natureza" IN ('despesa', 'receita')), CONSTRAINT "PK_c1f0087148f115482c66d1a52ee" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD "recorrencia_id" uuid`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD "competencia_recorrencia" date`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "ck_lancamentos_recorrencia" CHECK (("recorrencia_id" IS NULL) = ("competencia_recorrencia" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "uq_lancamentos_recorrencia" UNIQUE ("recorrencia_id", "competencia_recorrencia")`);
        await queryRunner.query(`ALTER TABLE "recorrencias" ADD CONSTRAINT "FK_b5496203746801a552c9ba90c1b" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "recorrencias" ADD CONSTRAINT "FK_46f4f9633e8eb64e8f2bbd5c3f6" FOREIGN KEY ("pessoa_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_e366dd4977627526f3a094403f4" FOREIGN KEY ("recorrencia_id") REFERENCES "recorrencias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_e366dd4977627526f3a094403f4"`);
        await queryRunner.query(`ALTER TABLE "recorrencias" DROP CONSTRAINT "FK_46f4f9633e8eb64e8f2bbd5c3f6"`);
        await queryRunner.query(`ALTER TABLE "recorrencias" DROP CONSTRAINT "FK_b5496203746801a552c9ba90c1b"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "uq_lancamentos_recorrencia"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "ck_lancamentos_recorrencia"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP COLUMN "competencia_recorrencia"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP COLUMN "recorrencia_id"`);
        await queryRunner.query(`DROP TABLE "recorrencias"`);
    }

}
