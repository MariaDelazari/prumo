import type { MigrationInterface, QueryRunner } from "typeorm";

/** Pessoa sem relacionamento marcado passa a valer (antes era obrigatório ao menos um). */
export class RelacionamentoOpcional1797150000000 implements MigrationInterface {
  name = "RelacionamentoOpcional1797150000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "pessoas" DROP CONSTRAINT "ck_pessoas_relacionamentos"`);
    await queryRunner.query(
      `ALTER TABLE "pessoas" ADD CONSTRAINT "ck_pessoas_relacionamentos" CHECK ("relacionamentos" <@ ARRAY['fornecedor', 'cliente', 'devedor', 'credor', 'fonte_renda', 'outro']::varchar[])`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Quem ficou sem relacionamento volta a ter "outro", para a regra antiga valer.
    await queryRunner.query(
      `UPDATE "pessoas" SET "relacionamentos" = ARRAY['outro'] WHERE cardinality("relacionamentos") = 0`,
    );
    await queryRunner.query(`ALTER TABLE "pessoas" DROP CONSTRAINT "ck_pessoas_relacionamentos"`);
    await queryRunner.query(
      `ALTER TABLE "pessoas" ADD CONSTRAINT "ck_pessoas_relacionamentos" CHECK (cardinality("relacionamentos") > 0 AND "relacionamentos" <@ ARRAY['fornecedor', 'cliente', 'devedor', 'credor', 'fonte_renda', 'outro']::varchar[])`,
    );
  }
}
