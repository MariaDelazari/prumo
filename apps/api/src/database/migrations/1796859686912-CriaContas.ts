import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaContas1796859686912 implements MigrationInterface {
    name = 'CriaContas1796859686912'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "contas" ("id" uuid NOT NULL DEFAULT uuidv7(), "nome" character varying(100) NOT NULL, "tipo" character varying(20) NOT NULL, "instituicao_id" uuid, "saldo_inicial" bigint NOT NULL, "data_saldo_inicial" date NOT NULL, "ativa" boolean NOT NULL DEFAULT true, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_contas_carteira_sem_instituicao" CHECK ("tipo" <> 'carteira' OR "instituicao_id" IS NULL), CONSTRAINT "ck_contas_tipo" CHECK ("tipo" IN ('corrente', 'poupanca', 'investimento', 'carteira', 'outra')), CONSTRAINT "PK_f5a347b0829de9a7a38cf1d052f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_f45d7959b1343d5e50d72ea8b6" ON "contas"  ("instituicao_id") `);
        await queryRunner.query(`ALTER TABLE "contas" ADD CONSTRAINT "FK_f45d7959b1343d5e50d72ea8b6a" FOREIGN KEY ("instituicao_id") REFERENCES "instituicoes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        // Escrito à mão: o TypeORM não gera índices sobre expressões.
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_contas_nome" ON "contas" (lower("nome"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "contas" DROP CONSTRAINT "FK_f45d7959b1343d5e50d72ea8b6a"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f45d7959b1343d5e50d72ea8b6"`);
        await queryRunner.query(`DROP TABLE "contas"`);
    }

}
