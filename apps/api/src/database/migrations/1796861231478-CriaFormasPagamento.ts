import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaFormasPagamento1796861231478 implements MigrationInterface {
    name = 'CriaFormasPagamento1796861231478'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "formas_pagamento" ("id" uuid NOT NULL DEFAULT uuidv7(), "nome" character varying(60) NOT NULL, "tipo" character varying(20) NOT NULL, "conta_id" uuid, "ativa" boolean NOT NULL DEFAULT true, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_formas_pagamento_credito_sem_conta" CHECK ("tipo" <> 'credito' OR "conta_id" IS NULL), CONSTRAINT "ck_formas_pagamento_tipo" CHECK ("tipo" IN ('dinheiro', 'pix', 'debito', 'credito', 'boleto', 'transferencia', 'debito_automatico', 'outra')), CONSTRAINT "PK_5b5d877a6f1151d30f25084b386" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_b8ae6113ba08e056273ac1f5ed" ON "formas_pagamento"  ("conta_id") `);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "FK_b8ae6113ba08e056273ac1f5eda" FOREIGN KEY ("conta_id") REFERENCES "contas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        // Escrito à mão: o TypeORM não gera índices sobre expressões.
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_formas_pagamento_nome" ON "formas_pagamento" (lower("nome"))`);
        // Lista inicial; cada uma pode ser renomeada, ligada a uma conta, desativada ou excluída.
        await queryRunner.query(`INSERT INTO "formas_pagamento" ("nome", "tipo") VALUES ('Dinheiro', 'dinheiro'), ('PIX', 'pix'), ('Cartão de débito', 'debito'), ('Cartão de crédito', 'credito'), ('Boleto', 'boleto'), ('Transferência', 'transferencia'), ('Débito automático', 'debito_automatico')`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "FK_b8ae6113ba08e056273ac1f5eda"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b8ae6113ba08e056273ac1f5ed"`);
        await queryRunner.query(`DROP TABLE "formas_pagamento"`);
    }

}
