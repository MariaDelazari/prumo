import type { MigrationInterface, QueryRunner } from "typeorm";

export class RegrasImportacao1797080000000 implements MigrationInterface {
    name = 'RegrasImportacao1797080000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "regras_importacao" ("id" uuid NOT NULL DEFAULT uuidv7(), "usuario_id" uuid NOT NULL, "texto" character varying(60) NOT NULL, "categoria_id" uuid NOT NULL, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4805fe4c214f0045185224d7f6a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_regras_importacao_texto" ON "regras_importacao"  ("usuario_id", "texto") `);
        await queryRunner.query(`ALTER TABLE "regras_importacao" ADD CONSTRAINT "FK_ea75d395b543679f6865ba360e2" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "regras_importacao" ADD CONSTRAINT "FK_24e3b32c3546815bdcceadfbad2" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "regras_importacao" DROP CONSTRAINT "FK_24e3b32c3546815bdcceadfbad2"`);
        await queryRunner.query(`ALTER TABLE "regras_importacao" DROP CONSTRAINT "FK_ea75d395b543679f6865ba360e2"`);
        await queryRunner.query(`DROP INDEX "public"."uq_regras_importacao_texto"`);
        await queryRunner.query(`DROP TABLE "regras_importacao"`);
    }

}
