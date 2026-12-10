import type { MigrationInterface, QueryRunner } from "typeorm";

export class AdicionaIconeCorCategorias1796862523998 implements MigrationInterface {
    name = 'AdicionaIconeCorCategorias1796862523998'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "categorias" ADD "icone" character varying(20)`);
        await queryRunner.query(`ALTER TABLE "categorias" ADD "cor" character varying(20)`);
        // Ícone e cor para as categorias principais que já existem (as da lista inicial
        // ganham os seus; qualquer outra fica com "outros" em cinza, e pode ser trocada).
        await queryRunner.query(`
            UPDATE "categorias" AS c SET "icone" = v.icone, "cor" = v.cor
            FROM (VALUES
                ('Alimentação', 'refeicao', 'laranja'), ('Moradia', 'casa', 'azul'),
                ('Transporte', 'carro', 'indigo'), ('Saúde', 'saude', 'vermelho'),
                ('Educação', 'educacao', 'amarelo'), ('Lazer', 'lazer', 'rosa'),
                ('Assinaturas', 'assinatura', 'roxo'), ('Compras pessoais', 'compras', 'ciano'),
                ('Salário', 'salario', 'verde'), ('Freelance', 'freelance', 'azul'),
                ('Vendas', 'vendas', 'laranja'), ('Rendimentos', 'rendimentos', 'roxo'),
                ('Outros recebimentos', 'dinheiro', 'cinza')
            ) AS v (nome, icone, cor)
            WHERE c."pai_id" IS NULL AND c."nome" = v.nome
        `);
        await queryRunner.query(`UPDATE "categorias" SET "icone" = 'outros', "cor" = 'cinza' WHERE "pai_id" IS NULL AND "icone" IS NULL`);
        await queryRunner.query(`ALTER TABLE "categorias" ADD CONSTRAINT "ck_categorias_icone_cor" CHECK (("pai_id" IS NULL) = ("icone" IS NOT NULL AND "cor" IS NOT NULL) AND ("icone" IS NULL) = ("cor" IS NULL))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "categorias" DROP CONSTRAINT "ck_categorias_icone_cor"`);
        await queryRunner.query(`ALTER TABLE "categorias" DROP COLUMN "cor"`);
        await queryRunner.query(`ALTER TABLE "categorias" DROP COLUMN "icone"`);
    }

}
