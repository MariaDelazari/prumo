import type { MigrationInterface, QueryRunner } from "typeorm";

export class CartaoComoFormaPagamento1796942819281 implements MigrationInterface {
    name = 'CartaoComoFormaPagamento1796942819281'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "faturas" DROP CONSTRAINT "FK_88d510ba2f26d9d2005908b315a"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_303c6721f54a165d9b051ba6a3c"`);
        await queryRunner.query(`ALTER TABLE "faturas" ADD CONSTRAINT "FK_88d510ba2f26d9d2005908b315a" FOREIGN KEY ("cartao_id") REFERENCES "formas_pagamento"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_303c6721f54a165d9b051ba6a3c" FOREIGN KEY ("cartao_id") REFERENCES "formas_pagamento"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        // Feito à mão: o cartão de crédito passou a ser uma forma de pagamento (tipo "credito",
        // com os dados do cartão nos detalhes). A tabela própria, ainda vazia, sai.
        await queryRunner.query(`DROP TABLE "cartoes"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_tipo"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_tipo" CHECK ("tipo" IN ('dinheiro', 'pix', 'debito', 'credito', 'boleto', 'transferencia', 'debito_automatico', 'outra'))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_tipo"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_tipo" CHECK ("tipo" IN ('dinheiro', 'pix', 'debito', 'boleto', 'transferencia', 'debito_automatico', 'outra'))`);
        await queryRunner.query(`CREATE TABLE "cartoes" ("id" uuid NOT NULL DEFAULT uuidv7(), "nome" character varying(60) NOT NULL, "instituicao_id" uuid, "final" character(4), "limite" bigint, "dia_fechamento" smallint NOT NULL, "dia_vencimento" smallint NOT NULL, "conta_pagamento_id" uuid, "ativa" boolean NOT NULL DEFAULT true, "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_cartoes_dias" CHECK ("dia_fechamento" BETWEEN 1 AND 31 AND "dia_vencimento" BETWEEN 1 AND 31), CONSTRAINT "ck_cartoes_limite" CHECK ("limite" IS NULL OR "limite" > 0), CONSTRAINT "ck_cartoes_final" CHECK ("final" IS NULL OR "final" ~ '^[0-9]{4}$'), CONSTRAINT "PK_3e003b4e4bc003e65b11ec76e5a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "cartoes" ADD CONSTRAINT "FK_a880f82fafced95b7200efa982f" FOREIGN KEY ("instituicao_id") REFERENCES "instituicoes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "cartoes" ADD CONSTRAINT "FK_e427b15d7419ee94091cadf22e6" FOREIGN KEY ("conta_pagamento_id") REFERENCES "contas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_303c6721f54a165d9b051ba6a3c"`);
        await queryRunner.query(`ALTER TABLE "faturas" DROP CONSTRAINT "FK_88d510ba2f26d9d2005908b315a"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_303c6721f54a165d9b051ba6a3c" FOREIGN KEY ("cartao_id") REFERENCES "cartoes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "faturas" ADD CONSTRAINT "FK_88d510ba2f26d9d2005908b315a" FOREIGN KEY ("cartao_id") REFERENCES "cartoes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

}
