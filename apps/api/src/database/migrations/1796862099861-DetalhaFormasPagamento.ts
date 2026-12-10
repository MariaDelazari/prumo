import type { MigrationInterface, QueryRunner } from "typeorm";

export class DetalhaFormasPagamento1796862099861 implements MigrationInterface {
    name = 'DetalhaFormasPagamento1796862099861'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_credito_sem_conta"`);
        // Agora toda forma (menos crédito) passa por uma conta: as formas genéricas da lista
        // inicial, sem conta, deixam de fazer sentido. Nada as referencia ainda.
        await queryRunner.query(`DELETE FROM "formas_pagamento" WHERE "conta_id" IS NULL`);
        // Padrões só para preencher linhas que já existam; depois a aplicação sempre informa.
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD "uso" character varying(15) NOT NULL DEFAULT 'ambos'`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ALTER COLUMN "uso" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD "detalhes" jsonb NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`UPDATE "formas_pagamento" SET "detalhes" = '{"tipoChave": null, "chave": null}' WHERE "tipo" = 'pix'`);
        await queryRunner.query(`UPDATE "formas_pagamento" SET "detalhes" = '{"agencia": null, "posto": null, "codigoBeneficiario": null, "juros": null, "multa": null, "diasProtesto": null, "diasValidade": null, "comPix": false}' WHERE "tipo" = 'boleto'`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ALTER COLUMN "detalhes" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD "observacao" character varying(500)`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_conta" CHECK (("tipo" = 'credito') = ("conta_id" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_uso" CHECK ("uso" IN ('pagamentos', 'recebimentos', 'ambos'))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_uso"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP CONSTRAINT "ck_formas_pagamento_conta"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP COLUMN "observacao"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP COLUMN "detalhes"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP COLUMN "uso"`);
        await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD CONSTRAINT "ck_formas_pagamento_credito_sem_conta" CHECK ((((tipo)::text <> 'credito'::text) OR (conta_id IS NULL)))`);
    }

}
