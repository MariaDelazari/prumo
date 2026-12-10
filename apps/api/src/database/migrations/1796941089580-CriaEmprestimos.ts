import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaEmprestimos1796941089580 implements MigrationInterface {
    name = 'CriaEmprestimos1796941089580'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD "valor_emprestado" bigint`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD "lancamento_id" uuid`);
        // Feito à mão: o TypeORM não percebe a mudança de um CHECK que manteve o nome.
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_vinculo"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_vinculo" CHECK (("origem" = 'baixa' AND "parcela_id" IS NOT NULL AND "transferencia_id" IS NULL) OR ("origem" = 'transferencia' AND "transferencia_id" IS NOT NULL AND "parcela_id" IS NULL) OR ("origem" = 'ajuste' AND "justificativa" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL) OR ("origem" = 'emprestimo' AND "lancamento_id" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_434baf7634debc0b6ccd8cf4576"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ALTER COLUMN "categoria_id" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ALTER COLUMN "classificacao" DROP NOT NULL`);
        await queryRunner.query(`CREATE INDEX "IDX_d51d3f716d08fe143147a9fe45" ON "movimentacoes"  ("lancamento_id") `);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "ck_lancamentos_tipo" CHECK (("natureza" IN ('despesa', 'receita') AND "categoria_id" IS NOT NULL AND "classificacao" IS NOT NULL AND "valor_emprestado" IS NULL) OR ("natureza" IN ('emprestimo_concedido', 'emprestimo_tomado') AND "categoria_id" IS NULL AND "classificacao" IS NULL AND "pessoa_id" IS NOT NULL AND "valor_emprestado" > 0 AND "valor_emprestado" <= "valor_total"))`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_434baf7634debc0b6ccd8cf4576" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "FK_d51d3f716d08fe143147a9fe45a" FOREIGN KEY ("lancamento_id") REFERENCES "lancamentos"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "FK_d51d3f716d08fe143147a9fe45a"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_434baf7634debc0b6ccd8cf4576"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "ck_lancamentos_tipo"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d51d3f716d08fe143147a9fe45"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ALTER COLUMN "classificacao" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ALTER COLUMN "categoria_id" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_434baf7634debc0b6ccd8cf4576" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_vinculo"`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_vinculo" CHECK (("origem" = 'baixa' AND "parcela_id" IS NOT NULL AND "transferencia_id" IS NULL) OR ("origem" = 'transferencia' AND "transferencia_id" IS NOT NULL AND "parcela_id" IS NULL) OR ("origem" = 'ajuste' AND "justificativa" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "movimentacoes" DROP COLUMN "lancamento_id"`);
        await queryRunner.query(`ALTER TABLE "lancamentos" DROP COLUMN "valor_emprestado"`);
    }

}
