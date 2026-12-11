import type { MigrationInterface, QueryRunner } from "typeorm";

export class CriaOrcamentos1796981644066 implements MigrationInterface {
    name = 'CriaOrcamentos1796981644066'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "orcamentos" ("id" uuid NOT NULL DEFAULT uuidv7(), "categoria_id" uuid NOT NULL, "competencia" date NOT NULL, "limite" bigint NOT NULL, CONSTRAINT "uq_orcamentos_mes" UNIQUE ("categoria_id", "competencia"), CONSTRAINT "ck_orcamentos_limite" CHECK ("limite" > 0), CONSTRAINT "PK_de8d614c38e188b63ae17830fb2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "orcamentos" ADD CONSTRAINT "FK_6b56835a7de71b416fc4dfdf222" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "orcamentos" DROP CONSTRAINT "FK_6b56835a7de71b416fc4dfdf222"`);
        await queryRunner.query(`DROP TABLE "orcamentos"`);
    }

}
