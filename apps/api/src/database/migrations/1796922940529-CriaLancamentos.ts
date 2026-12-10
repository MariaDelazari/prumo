import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaLancamentos1796922940529 implements MigrationInterface {
    name = 'CriaLancamentos1796922940529'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "auditoria" ("id" uuid NOT NULL DEFAULT uuidv7(), "usuario_id" uuid NOT NULL, "entidade" character varying(40) NOT NULL, "entidade_id" uuid NOT NULL, "acao" character varying(40) NOT NULL, "antes" jsonb, "depois" jsonb, "request_id" character varying(64), "ip" character varying(64), "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_135fe98308816fe3a2d458e6637" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_be3b6ceb1916474796469ae9f7" ON "auditoria"  ("entidade", "entidade_id") `);
        await queryRunner.query(`CREATE TABLE "idempotencia" ("id" uuid NOT NULL DEFAULT uuidv7(), "usuario_id" uuid NOT NULL, "chave" uuid NOT NULL, "rota" character varying(100) NOT NULL, "hash_corpo" character(64) NOT NULL, "status" smallint, "resposta" jsonb, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_idempotencia_chave" UNIQUE ("usuario_id", "chave"), CONSTRAINT "PK_c6c15b570d7656dbf4d1cf7f9c9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "parcelas" ("id" uuid NOT NULL DEFAULT uuidv7(), "lancamento_id" uuid NOT NULL, "numero" smallint NOT NULL, "valor" bigint NOT NULL, "valor_pago" bigint NOT NULL DEFAULT '0', "vencimento" date NOT NULL, "cancelada_em" TIMESTAMP WITH TIME ZONE, CONSTRAINT "uq_parcelas_numero" UNIQUE ("lancamento_id", "numero"), CONSTRAINT "ck_parcelas_valor_pago" CHECK ("valor_pago" >= 0 AND "valor_pago" <= "valor"), CONSTRAINT "ck_parcelas_valor" CHECK ("valor" > 0), CONSTRAINT "PK_2081f431fed935a5bb1da9f420b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_2af9535fd69b0522d12c742450" ON "parcelas"  ("vencimento") `);
        await queryRunner.query(`CREATE TABLE "lancamentos" ("id" uuid NOT NULL DEFAULT uuidv7(), "natureza" character varying(10) NOT NULL, "descricao" character varying(150) NOT NULL, "data" date NOT NULL, "categoria_id" uuid NOT NULL, "pessoa_id" uuid, "classificacao" character varying(10) NOT NULL, "observacao" character varying(1000), "valor_total" bigint NOT NULL, "cancelado_em" TIMESTAMP WITH TIME ZONE, "motivo_cancelamento" character varying(500), "versao" integer NOT NULL DEFAULT '1', "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_lancamentos_cancelamento" CHECK (("cancelado_em" IS NULL) = ("motivo_cancelamento" IS NULL)), CONSTRAINT "ck_lancamentos_valor" CHECK ("valor_total" > 0), CONSTRAINT "ck_lancamentos_classificacao" CHECK ("classificacao" IN ('fixa', 'variavel')), CONSTRAINT "ck_lancamentos_natureza" CHECK ("natureza" IN ('despesa', 'receita')), CONSTRAINT "PK_863ece961e659a6e426dcff9d90" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_48b3ff6286d5b356c8f4279359" ON "lancamentos"  ("data") `);
        await queryRunner.query(`CREATE INDEX "IDX_434baf7634debc0b6ccd8cf457" ON "lancamentos"  ("categoria_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_b5022e2a79c39bcc8e83c562c7" ON "lancamentos"  ("pessoa_id") `);
        await queryRunner.query(`CREATE TABLE "movimentacoes" ("id" uuid NOT NULL DEFAULT uuidv7(), "conta_id" uuid NOT NULL, "data" date NOT NULL, "direcao" character varying(10) NOT NULL, "valor" bigint NOT NULL, "origem" character varying(20) NOT NULL, "parcela_id" uuid, "forma_pagamento_id" uuid, "anulada_em" TIMESTAMP WITH TIME ZONE, "motivo_anulacao" character varying(500), "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_movimentacoes_anulacao" CHECK (("anulada_em" IS NULL) = ("motivo_anulacao" IS NULL)), CONSTRAINT "ck_movimentacoes_baixa" CHECK ("origem" <> 'baixa' OR "parcela_id" IS NOT NULL), CONSTRAINT "ck_movimentacoes_valor" CHECK ("valor" > 0), CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa')), CONSTRAINT "ck_movimentacoes_direcao" CHECK ("direcao" IN ('entrada', 'saida')), CONSTRAINT "PK_1d0b888647c176e4c3d6905d3ea" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_cadfea573bac107874c354c276" ON "movimentacoes"  ("conta_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_aea8c94c77d9fb7174429579a5" ON "movimentacoes"  ("parcela_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_89922b23507c8e2bf62c48ba07" ON "movimentacoes"  ("forma_pagamento_id") `);
        await queryRunner.query(`ALTER TABLE "auditoria" ADD CONSTRAINT "FK_e3351946be53c7cd3286ed4c49d" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "idempotencia" ADD CONSTRAINT "FK_bdba64518b423d70a8d737991f7" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "parcelas" ADD CONSTRAINT "FK_5a62107994037f561291b2e3bdd" FOREIGN KEY ("lancamento_id") REFERENCES "lancamentos"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_434baf7634debc0b6ccd8cf4576" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_b5022e2a79c39bcc8e83c562c73" FOREIGN KEY ("pessoa_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "FK_cadfea573bac107874c354c2760" FOREIGN KEY ("conta_id") REFERENCES "contas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "FK_aea8c94c77d9fb7174429579a53" FOREIGN KEY ("parcela_id") REFERENCES "parcelas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "FK_89922b23507c8e2bf62c48ba072" FOREIGN KEY ("forma_pagamento_id") REFERENCES "formas_pagamento"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "FK_89922b23507c8e2bf62c48ba072"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "FK_aea8c94c77d9fb7174429579a53"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "FK_cadfea573bac107874c354c2760"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_b5022e2a79c39bcc8e83c562c73"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_434baf7634debc0b6ccd8cf4576"`);
        await queryRunner.query(`ALTER TABLE "parcelas" DROP CONSTRAINT "FK_5a62107994037f561291b2e3bdd"`);
        await queryRunner.query(`ALTER TABLE "idempotencia" DROP CONSTRAINT "FK_bdba64518b423d70a8d737991f7"`);
        await queryRunner.query(`ALTER TABLE "auditoria" DROP CONSTRAINT "FK_e3351946be53c7cd3286ed4c49d"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_89922b23507c8e2bf62c48ba07"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_aea8c94c77d9fb7174429579a5"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_cadfea573bac107874c354c276"`);
        await queryRunner.query(`DROP TABLE "movimentacoes"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b5022e2a79c39bcc8e83c562c7"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_434baf7634debc0b6ccd8cf457"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_48b3ff6286d5b356c8f4279359"`);
        await queryRunner.query(`DROP TABLE "lancamentos"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_2af9535fd69b0522d12c742450"`);
        await queryRunner.query(`DROP TABLE "parcelas"`);
        await queryRunner.query(`DROP TABLE "idempotencia"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_be3b6ceb1916474796469ae9f7"`);
        await queryRunner.query(`DROP TABLE "auditoria"`);
    }

}
