import type { MigrationInterface, QueryRunner } from "typeorm";

/** As ações de cada tela quando esta migration foi escrita (o catálogo pode mudar depois). */
const ACOES: Record<string, string[]> = {
  lancamentos: [
    "ver",
    "criar",
    "editar",
    "cancelar",
    "pagar",
    "estornar",
    "transferir",
    "ajustar",
    "recorrencias",
    "importar",
  ],
  pessoas: ["ver", "criar", "editar", "excluir"],
  orcamento: ["ver", "editar"],
  metas: ["ver", "criar", "editar", "excluir", "guardar", "compartilhar"],
  relatorios: ["ver", "exportar"],
  contas: ["ver", "criar", "editar", "excluir"],
  formas_pagamento: ["ver", "criar", "editar", "excluir"],
  categorias: ["ver", "criar", "editar", "excluir"],
  instituicoes: ["ver", "criar", "editar", "excluir"],
  usuarios: ["ver", "criar", "editar"],
  grupos: ["ver", "criar", "editar", "excluir"],
};

/**
 * Uma permissão por ação: { contas: "editar" } vira ["contas.ver", "contas.criar", ...].
 * Cada grupo continua liberando exatamente o que liberava: "ver" só a consulta, "editar" tudo.
 */
export class PermissaoPorAcao1797120000000 implements MigrationInterface {
  name = "PermissaoPorAcao1797120000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const grupos: { id: string; permissoes: Record<string, string> }[] = await queryRunner.query(
      `SELECT "id", "permissoes" FROM "grupos_permissao"`,
    );
    for (const { id, permissoes } of grupos) {
      const lista = Object.entries(permissoes).flatMap(([area, nivel]) =>
        (nivel === "editar" ? (ACOES[area] ?? []) : ["ver"]).map((acao) => `${area}.${acao}`),
      );
      await queryRunner.query(`UPDATE "grupos_permissao" SET "permissoes" = $1 WHERE "id" = $2`, [
        JSON.stringify(lista),
        id,
      ]);
    }
    await queryRunner.query(
      `ALTER TABLE "grupos_permissao" ALTER COLUMN "permissoes" SET DEFAULT '[]'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const grupos: { id: string; permissoes: string[] }[] = await queryRunner.query(
      `SELECT "id", "permissoes" FROM "grupos_permissao"`,
    );
    for (const { id, permissoes } of grupos) {
      // Volta para o nível: qualquer ação além de ver conta como "editar".
      const niveis: Record<string, string> = {};
      for (const permissao of permissoes) {
        const [area = "", acao] = permissao.split(".");
        if (acao !== "ver" || !niveis[area]) niveis[area] = acao === "ver" ? "ver" : "editar";
      }
      await queryRunner.query(`UPDATE "grupos_permissao" SET "permissoes" = $1 WHERE "id" = $2`, [
        JSON.stringify(niveis),
        id,
      ]);
    }
    await queryRunner.query(
      `ALTER TABLE "grupos_permissao" ALTER COLUMN "permissoes" SET DEFAULT '{}'`,
    );
  }
}
