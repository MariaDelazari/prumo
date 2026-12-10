import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Prepara os empréstimos sem recriar colunas (o gerador do TypeORM recriaria "natureza"
 * ao mudar o tamanho, apagando os dados): só aumenta a coluna e amplia as regras.
 */
export class AmpliaNaturezas1796941000000 implements MigrationInterface {
  name = "AmpliaNaturezas1796941000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "lancamentos" ALTER COLUMN "natureza" TYPE character varying(20)`);
    await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "ck_lancamentos_natureza"`);
    await queryRunner.query(
      `ALTER TABLE "lancamentos" ADD CONSTRAINT "ck_lancamentos_natureza" CHECK ("natureza" IN ('despesa', 'receita', 'emprestimo_concedido', 'emprestimo_tomado'))`,
    );
    await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_origem"`);
    await queryRunner.query(
      `ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa', 'transferencia', 'ajuste', 'emprestimo'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "movimentacoes" DROP CONSTRAINT "ck_movimentacoes_origem"`);
    await queryRunner.query(
      `ALTER TABLE "movimentacoes" ADD CONSTRAINT "ck_movimentacoes_origem" CHECK ("origem" IN ('baixa', 'transferencia', 'ajuste'))`,
    );
    await queryRunner.query(`ALTER TABLE "lancamentos" DROP CONSTRAINT "ck_lancamentos_natureza"`);
    await queryRunner.query(
      `ALTER TABLE "lancamentos" ADD CONSTRAINT "ck_lancamentos_natureza" CHECK ("natureza" IN ('despesa', 'receita'))`,
    );
    await queryRunner.query(`ALTER TABLE "lancamentos" ALTER COLUMN "natureza" TYPE character varying(10)`);
  }
}
