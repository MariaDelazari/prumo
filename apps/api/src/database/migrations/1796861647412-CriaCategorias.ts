import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaCategorias1796861647412 implements MigrationInterface {
    name = 'CriaCategorias1796861647412'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "categorias" ("id" uuid NOT NULL DEFAULT uuidv7(), "nome" character varying(60) NOT NULL, "tipo" character varying(10) NOT NULL, "pai_id" uuid, "ativa" boolean NOT NULL DEFAULT true, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_categorias_pai_diferente" CHECK ("pai_id" <> "id"), CONSTRAINT "ck_categorias_tipo" CHECK ("tipo" IN ('despesa', 'receita')), CONSTRAINT "PK_3886a26251605c571c6b4f861fe" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_f550eebbb89d218c0af7dbaa63" ON "categorias"  ("pai_id") `);
        await queryRunner.query(`ALTER TABLE "categorias" ADD CONSTRAINT "FK_f550eebbb89d218c0af7dbaa63b" FOREIGN KEY ("pai_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        // Escrito à mão: o TypeORM não gera índices sobre expressões. NULLS NOT DISTINCT faz
        // duas categorias principais (pai_id nulo) com o mesmo nome também contarem como repetidas.
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_categorias_nome" ON "categorias" ("tipo", "pai_id", lower("nome")) NULLS NOT DISTINCT`);
        // Lista inicial; cada uma pode ser renomeada, desativada ou excluída.
        await queryRunner.query(`
            WITH maes AS (
                INSERT INTO "categorias" ("nome", "tipo") VALUES
                    ('Alimentação', 'despesa'), ('Moradia', 'despesa'), ('Transporte', 'despesa'),
                    ('Saúde', 'despesa'), ('Educação', 'despesa'), ('Lazer', 'despesa'),
                    ('Assinaturas', 'despesa'), ('Compras pessoais', 'despesa'),
                    ('Salário', 'receita'), ('Freelance', 'receita'), ('Vendas', 'receita'),
                    ('Rendimentos', 'receita'), ('Outros recebimentos', 'receita')
                RETURNING "id", "nome"
            )
            INSERT INTO "categorias" ("nome", "tipo", "pai_id")
            SELECT filha.nome, 'despesa', maes.id
            FROM (VALUES
                ('Alimentação', 'Mercado'), ('Alimentação', 'Restaurante'), ('Alimentação', 'Delivery'),
                ('Moradia', 'Aluguel'), ('Moradia', 'Energia'), ('Moradia', 'Água'),
                ('Transporte', 'Combustível'), ('Transporte', 'Manutenção')
            ) AS filha (mae, nome)
            JOIN maes ON maes.nome = filha.mae
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "categorias" DROP CONSTRAINT "FK_f550eebbb89d218c0af7dbaa63b"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f550eebbb89d218c0af7dbaa63"`);
        await queryRunner.query(`DROP TABLE "categorias"`);
    }

}
