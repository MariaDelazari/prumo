import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Uma permissão por tela: "planejamento" vira orçamento e metas; "cadastros" vira contas,
 * formas de pagamento, categorias e instituições; "usuarios" ganha "grupos" à parte.
 * Cada grupo continua liberando exatamente o que liberava (mesmo nível).
 */
export class PermissaoPorTela1797090000000 implements MigrationInterface {
  name = "PermissaoPorTela1797090000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "grupos_permissao" SET "permissoes" =
        ("permissoes" - 'planejamento' - 'cadastros')
        || CASE WHEN "permissoes" ? 'planejamento' THEN jsonb_build_object(
             'orcamento', "permissoes"->'planejamento',
             'metas', "permissoes"->'planejamento') ELSE '{}'::jsonb END
        || CASE WHEN "permissoes" ? 'cadastros' THEN jsonb_build_object(
             'contas', "permissoes"->'cadastros',
             'formas_pagamento', "permissoes"->'cadastros',
             'categorias', "permissoes"->'cadastros',
             'instituicoes', "permissoes"->'cadastros') ELSE '{}'::jsonb END
        || CASE WHEN "permissoes" ? 'usuarios' THEN jsonb_build_object(
             'grupos', "permissoes"->'usuarios') ELSE '{}'::jsonb END`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Volta pelo nível de metas e de contas (que vieram dos antigos, juntos).
    await queryRunner.query(`
      UPDATE "grupos_permissao" SET "permissoes" =
        ("permissoes" - 'orcamento' - 'metas' - 'contas' - 'formas_pagamento'
          - 'categorias' - 'instituicoes' - 'grupos')
        || CASE WHEN "permissoes" ? 'metas' THEN jsonb_build_object(
             'planejamento', "permissoes"->'metas') ELSE '{}'::jsonb END
        || CASE WHEN "permissoes" ? 'contas' THEN jsonb_build_object(
             'cadastros', "permissoes"->'contas') ELSE '{}'::jsonb END`);
  }
}
