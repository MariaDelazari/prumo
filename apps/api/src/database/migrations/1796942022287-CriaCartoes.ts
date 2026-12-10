import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaCartoes1796942022287 implements MigrationInterface {
    name = 'CriaCartoes1796942022287'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "cartoes" ("id" uuid NOT NULL DEFAULT uuidv7(), "nome" character varying(60) NOT NULL, "instituicao_id" uuid, "final" character(4), "limite" bigint, "dia_fechamento" smallint NOT NULL, "dia_vencimento" smallint NOT NULL, "conta_pagamento_id" uuid, "ativa" boolean NOT NULL DEFAULT true, "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_cartoes_dias" CHECK ("dia_fechamento" BETWEEN 1 AND 31 AND "dia_vencimento" BETWEEN 1 AND 31), CONSTRAINT "ck_cartoes_limite" CHECK ("limite" IS NULL OR "limite" > 0), CONSTRAINT "ck_cartoes_final" CHECK ("final" IS NULL OR "final" ~ '^[0-9]{4}$'), CONSTRAINT "PK_3e003b4e4bc003e65b11ec76e5a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "faturas" ("id" uuid NOT NULL DEFAULT uuidv7(), "cartao_id" uuid NOT NULL, "competencia" date NOT NULL, "fechamento" date NOT NULL, "vencimento" date NOT NULL, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_faturas_competencia" UNIQUE ("cartao_id", "competencia"), CONSTRAINT "ck_faturas_datas" CHECK ("fechamento" < "vencimento"), CONSTRAINT "PK_200eac30ec4a93df763293cf768" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_df8a628e04dc530d1f34f709c6" ON "faturas"  ("vencimento") `);
        await queryRunner.query(`ALTER TABLE "parcelas" ADD "fatura_id" uuid`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD "cartao_id" uuid`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD "fatura_id" uuid`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "FK_b8ae6113ba08e056273ac1f5eda"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ALTER COLUMN "conta_id" SET NOT NULL`);
        // Feito à mão: o TypeORM não percebe a mudança de um CHECK que manteve o nome.
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_conta"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_tipo"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_tipo" CHECK ("tipo" IN ('dinheiro', 'pix', 'debito', 'boleto', 'transferencia', 'debito_automatico', 'outra'))`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_conta" CHECK ("conta_id" IS NOT NULL)`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_origem"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa', 'transferencia', 'ajuste', 'emprestimo', 'fatura'))`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_vinculo"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_vinculo" CHECK (("origem" = 'baixa' AND "parcela_id" IS NOT NULL AND "transferencia_id" IS NULL) OR ("origem" = 'transferencia' AND "transferencia_id" IS NOT NULL AND "parcela_id" IS NULL) OR ("origem" = 'ajuste' AND "justificativa" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL) OR ("origem" = 'emprestimo' AND "lancamento_id" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL) OR ("origem" = 'fatura' AND "fatura_id" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL AND "lancamento_id" IS NULL))`);
        await queryRunner.query(`CREATE INDEX "IDX_a934823fe0129af2340da0d7e7" ON "parcelas"  ("fatura_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_303c6721f54a165d9b051ba6a3" ON "lancamentos"  ("cartao_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_af7f4f300fc49c88ac9d416a2c" ON "movimentacoes"  ("fatura_id") `);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "ck_lancamentos_cartao" CHECK ("cartao_id" IS NULL OR "natureza" = 'despesa')`);
        await queryRunner.query(`ALTER TABLE "cartoes" ADD CONSTRAINT "FK_a880f82fafced95b7200efa982f" FOREIGN KEY ("instituicao_id") REFERENCES "instituicoes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "cartoes" ADD CONSTRAINT "FK_e427b15d7419ee94091cadf22e6" FOREIGN KEY ("conta_pagamento_id") REFERENCES "contas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "faturas" ADD CONSTRAINT "FK_88d510ba2f26d9d2005908b315a" FOREIGN KEY ("cartao_id") REFERENCES "cartoes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "FK_b8ae6113ba08e056273ac1f5eda" FOREIGN KEY ("conta_id") REFERENCES "contas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "parcelas" ADD CONSTRAINT "FK_a934823fe0129af2340da0d7e72" FOREIGN KEY ("fatura_id") REFERENCES "faturas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_303c6721f54a165d9b051ba6a3c" FOREIGN KEY ("cartao_id") REFERENCES "cartoes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "FK_af7f4f300fc49c88ac9d416a2c1" FOREIGN KEY ("fatura_id") REFERENCES "faturas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "FK_af7f4f300fc49c88ac9d416a2c1"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_303c6721f54a165d9b051ba6a3c"`);
        await queryRunner.query(`ALTER TABLE "parcelas" DROP CONSTRAINT "FK_a934823fe0129af2340da0d7e72"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "FK_b8ae6113ba08e056273ac1f5eda"`);
        await queryRunner.query(`ALTER TABLE "faturas" DROP CONSTRAINT "FK_88d510ba2f26d9d2005908b315a"`);
        await queryRunner.query(`ALTER TABLE "cartoes" DROP CONSTRAINT "FK_e427b15d7419ee94091cadf22e6"`);
        await queryRunner.query(`ALTER TABLE "cartoes" DROP CONSTRAINT "FK_a880f82fafced95b7200efa982f"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "ck_lancamentos_cartao"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_af7f4f300fc49c88ac9d416a2c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_303c6721f54a165d9b051ba6a3"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_a934823fe0129af2340da0d7e7"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_conta"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_tipo"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_tipo" CHECK ("tipo" IN ('dinheiro', 'pix', 'debito', 'credito', 'boleto', 'transferencia', 'debito_automatico', 'outra'))`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_conta" CHECK (("tipo" = 'credito') = ("conta_id" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_origem"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa', 'transferencia', 'ajuste', 'emprestimo'))`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_vinculo"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_vinculo" CHECK (("origem" = 'baixa' AND "parcela_id" IS NOT NULL AND "transferencia_id" IS NULL) OR ("origem" = 'transferencia' AND "transferencia_id" IS NOT NULL AND "parcela_id" IS NULL) OR ("origem" = 'ajuste' AND "justificativa" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL) OR ("origem" = 'emprestimo' AND "lancamento_id" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ALTER COLUMN "conta_id" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "FK_b8ae6113ba08e056273ac1f5eda" FOREIGN KEY ("conta_id") REFERENCES "contas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP COLUMN "fatura_id"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP COLUMN "cartao_id"`);
        await queryRunner.query(`ALTER TABLE "parcelas" DROP COLUMN "fatura_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_df8a628e04dc530d1f34f709c6"`);
        await queryRunner.query(`DROP TABLE "faturas"`);
        await queryRunner.query(`DROP TABLE "cartoes"`);
    }

}
