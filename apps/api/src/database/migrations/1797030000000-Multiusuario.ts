import type { MigrationInterface, QueryRunner } from "typeorm";

export class Multiusuario1797030000000 implements MigrationInterface {
  name = "Multiusuario1797030000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_pessoas_documento"`);
    await queryRunner.query(
      `CREATE TABLE "grupos_permissao" ("id" uuid NOT NULL DEFAULT uuidv7(), "nome" character varying(60) NOT NULL, "administrador" boolean NOT NULL DEFAULT false, "permissoes" jsonb NOT NULL DEFAULT '{}', "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_ba3263327b3410bf0c2c716ef63" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_grupos_permissao_administrador" ON "grupos_permissao"  ("administrador") WHERE "administrador"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_grupos_permissao_nome" ON "grupos_permissao" (lower("nome"))`,
    );
    // O grupo que tem tudo: quem já usava o Prumo entra nele.
    await queryRunner.query(
      `INSERT INTO "grupos_permissao" ("nome", "administrador") VALUES ('Administrador', true)`,
    );
    await queryRunner.query(
      `CREATE TABLE "meta_participantes" ("meta_id" uuid NOT NULL, "usuario_id" uuid NOT NULL, CONSTRAINT "PK_d245c98e11b97e9d8830dcc6284" PRIMARY KEY ("meta_id", "usuario_id"))`,
    );
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "nome" character varying(100)`);
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "grupo_id" uuid`);
    await queryRunner.query(`ALTER TABLE "categorias" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "instituicoes" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "contas" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "formas_pagamento" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "pessoas" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "recorrencias" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "faturas" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "parcelas" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "lancamentos" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "anexos" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "transferencias" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "movimentacoes" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "metas" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "meta_movimentos" ADD "usuario_id" uuid`);
    await queryRunner.query(`ALTER TABLE "orcamentos" ADD "usuario_id" uuid`);
    await queryRunner.query(
      `UPDATE "usuarios" SET "nome" = split_part("email", '@', 1), "grupo_id" = (SELECT "id" FROM "grupos_permissao" WHERE "administrador")`,
    );
    await queryRunner.query(`ALTER TABLE "usuarios" ALTER COLUMN "nome" SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE "usuarios" ALTER COLUMN "grupo_id" SET NOT NULL`);
    // Tudo o que já existe é de quem já usava o Prumo (o primeiro usuário). Num banco sem
    // usuário só há as categorias padrão, que agora nascem com cada usuário novo.
    await queryRunner.query(`DELETE FROM "categorias" WHERE NOT EXISTS (SELECT 1 FROM "usuarios")`);
    await queryRunner.query(
      `UPDATE "categorias" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "categorias" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "instituicoes" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "instituicoes" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "contas" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "contas" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "formas_pagamento" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(
      `ALTER TABLE "formas_pagamento" ALTER COLUMN "usuario_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `UPDATE "pessoas" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "pessoas" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "recorrencias" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "recorrencias" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "faturas" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "faturas" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "parcelas" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "parcelas" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "lancamentos" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "lancamentos" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "anexos" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "anexos" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "transferencias" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "transferencias" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "movimentacoes" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "movimentacoes" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "metas" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "metas" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "meta_movimentos" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "meta_movimentos" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(
      `UPDATE "orcamentos" SET "usuario_id" = (SELECT "id" FROM "usuarios" ORDER BY "criado_em" LIMIT 1)`,
    );
    await queryRunner.query(`ALTER TABLE "orcamentos" ALTER COLUMN "usuario_id" SET NOT NULL`);
    await queryRunner.query(`DROP INDEX "public"."uq_categorias_nome"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_categorias_nome" ON "categorias" ("usuario_id", "tipo", "pai_id", lower("nome")) NULLS NOT DISTINCT`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_contas_nome"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_contas_nome" ON "contas" ("usuario_id", lower("nome"))`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_formas_pagamento_nome"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_formas_pagamento_nome" ON "formas_pagamento" ("usuario_id", lower("nome"))`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_instituicoes_nome"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_instituicoes_nome" ON "instituicoes" ("usuario_id", lower("nome"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7da46858c3ebb047fa03b09bb9" ON "categorias"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7bd2e6897b8fb1d075b0ce6d4f" ON "instituicoes"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3b256ec1ae4debfee508cd2c4b" ON "contas"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_698513b52142c6e15826d34ede" ON "formas_pagamento"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_05317a7d44e07d0350228c6a96" ON "pessoas"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_pessoas_documento" ON "pessoas"  ("usuario_id", "documento") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8b7e59e7cec9be6060f3f1f1aa" ON "recorrencias"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b85549ea82d063f397ee2510ad" ON "faturas"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cbd85ac0c27e2ef07a676818af" ON "parcelas"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ed418bc37e544c01c94eec6c5f" ON "lancamentos"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1ed88f32d5c33ad81740fc3549" ON "anexos"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e2aded43a35362de858a3f87b6" ON "transferencias"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_eb2e9ececae91b7852dbfa2ca6" ON "movimentacoes"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_69b250db7f416272cc91af1867" ON "metas"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_933b228bbdab7557fce6a21f45" ON "meta_movimentos"  ("usuario_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_972db4c55e45c503f363bb06bc" ON "orcamentos"  ("usuario_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD CONSTRAINT "FK_55c0ac3855b0bf48b9a574c310f" FOREIGN KEY ("grupo_id") REFERENCES "grupos_permissao"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "categorias" ADD CONSTRAINT "FK_7da46858c3ebb047fa03b09bb9b" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "instituicoes" ADD CONSTRAINT "FK_7bd2e6897b8fb1d075b0ce6d4f4" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "contas" ADD CONSTRAINT "FK_3b256ec1ae4debfee508cd2c4b0" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "formas_pagamento" ADD CONSTRAINT "FK_698513b52142c6e15826d34edea" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pessoas" ADD CONSTRAINT "FK_05317a7d44e07d0350228c6a966" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recorrencias" ADD CONSTRAINT "FK_8b7e59e7cec9be6060f3f1f1aab" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "faturas" ADD CONSTRAINT "FK_b85549ea82d063f397ee2510ada" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "parcelas" ADD CONSTRAINT "FK_cbd85ac0c27e2ef07a676818af6" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lancamentos" ADD CONSTRAINT "FK_ed418bc37e544c01c94eec6c5f0" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "anexos" ADD CONSTRAINT "FK_1ed88f32d5c33ad81740fc35490" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "transferencias" ADD CONSTRAINT "FK_e2aded43a35362de858a3f87b6f" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimentacoes" ADD CONSTRAINT "FK_eb2e9ececae91b7852dbfa2ca65" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "metas" ADD CONSTRAINT "FK_69b250db7f416272cc91af18671" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "meta_movimentos" ADD CONSTRAINT "FK_933b228bbdab7557fce6a21f454" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "meta_participantes" ADD CONSTRAINT "FK_e14d1030b6517ecf86569dd9252" FOREIGN KEY ("meta_id") REFERENCES "metas"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "meta_participantes" ADD CONSTRAINT "FK_ca85845fd4056eac1c04e878915" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orcamentos" ADD CONSTRAINT "FK_972db4c55e45c503f363bb06bc9" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_categorias_nome"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_categorias_nome" ON "categorias" ("tipo", "pai_id", lower("nome")) NULLS NOT DISTINCT`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_contas_nome"`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_contas_nome" ON "contas" (lower("nome"))`);
    await queryRunner.query(`DROP INDEX "public"."uq_formas_pagamento_nome"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_formas_pagamento_nome" ON "formas_pagamento" (lower("nome"))`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_instituicoes_nome"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_instituicoes_nome" ON "instituicoes" (lower("nome"))`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_grupos_permissao_nome"`);
    await queryRunner.query(
      `ALTER TABLE "orcamentos" DROP CONSTRAINT "FK_972db4c55e45c503f363bb06bc9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "meta_participantes" DROP CONSTRAINT "FK_ca85845fd4056eac1c04e878915"`,
    );
    await queryRunner.query(
      `ALTER TABLE "meta_participantes" DROP CONSTRAINT "FK_e14d1030b6517ecf86569dd9252"`,
    );
    await queryRunner.query(
      `ALTER TABLE "meta_movimentos" DROP CONSTRAINT "FK_933b228bbdab7557fce6a21f454"`,
    );
    await queryRunner.query(`ALTER TABLE "metas" DROP CONSTRAINT "FK_69b250db7f416272cc91af18671"`);
    await queryRunner.query(
      `ALTER TABLE "movimentacoes" DROP CONSTRAINT "FK_eb2e9ececae91b7852dbfa2ca65"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transferencias" DROP CONSTRAINT "FK_e2aded43a35362de858a3f87b6f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "anexos" DROP CONSTRAINT "FK_1ed88f32d5c33ad81740fc35490"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lancamentos" DROP CONSTRAINT "FK_ed418bc37e544c01c94eec6c5f0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "parcelas" DROP CONSTRAINT "FK_cbd85ac0c27e2ef07a676818af6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "faturas" DROP CONSTRAINT "FK_b85549ea82d063f397ee2510ada"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recorrencias" DROP CONSTRAINT "FK_8b7e59e7cec9be6060f3f1f1aab"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pessoas" DROP CONSTRAINT "FK_05317a7d44e07d0350228c6a966"`,
    );
    await queryRunner.query(
      `ALTER TABLE "formas_pagamento" DROP CONSTRAINT "FK_698513b52142c6e15826d34edea"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contas" DROP CONSTRAINT "FK_3b256ec1ae4debfee508cd2c4b0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "instituicoes" DROP CONSTRAINT "FK_7bd2e6897b8fb1d075b0ce6d4f4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "categorias" DROP CONSTRAINT "FK_7da46858c3ebb047fa03b09bb9b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" DROP CONSTRAINT "FK_55c0ac3855b0bf48b9a574c310f"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_972db4c55e45c503f363bb06bc"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_933b228bbdab7557fce6a21f45"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_69b250db7f416272cc91af1867"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_eb2e9ececae91b7852dbfa2ca6"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_e2aded43a35362de858a3f87b6"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_1ed88f32d5c33ad81740fc3549"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_ed418bc37e544c01c94eec6c5f"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_cbd85ac0c27e2ef07a676818af"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b85549ea82d063f397ee2510ad"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8b7e59e7cec9be6060f3f1f1aa"`);
    await queryRunner.query(`DROP INDEX "public"."uq_pessoas_documento"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_05317a7d44e07d0350228c6a96"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_698513b52142c6e15826d34ede"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_3b256ec1ae4debfee508cd2c4b"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7bd2e6897b8fb1d075b0ce6d4f"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7da46858c3ebb047fa03b09bb9"`);
    await queryRunner.query(`ALTER TABLE "orcamentos" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "meta_movimentos" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "metas" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "movimentacoes" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "transferencias" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "anexos" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "lancamentos" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "parcelas" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "faturas" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "recorrencias" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "pessoas" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "formas_pagamento" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "contas" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "instituicoes" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "categorias" DROP COLUMN "usuario_id"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "grupo_id"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "nome"`);
    await queryRunner.query(`DROP TABLE "meta_participantes"`);
    await queryRunner.query(`DROP INDEX "public"."uq_grupos_permissao_administrador"`);
    await queryRunner.query(`DROP TABLE "grupos_permissao"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_pessoas_documento" ON "pessoas" USING btree ("documento") `,
    );
  }
}
