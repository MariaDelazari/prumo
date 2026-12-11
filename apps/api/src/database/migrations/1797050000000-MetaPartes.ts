import type { MigrationInterface, QueryRunner } from "typeorm";

export class MetaPartes1797050000000 implements MigrationInterface {
    name = 'MetaPartes1797050000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "meta_partes" ("meta_id" uuid NOT NULL, "usuario_id" uuid NOT NULL, "valor_alvo" bigint NOT NULL, CONSTRAINT "ck_meta_partes_valor" CHECK ("valor_alvo" > 0), CONSTRAINT "PK_5ecae5eb4c938a7560992f7b16a" PRIMARY KEY ("meta_id", "usuario_id"))`);
        await queryRunner.query(`ALTER TABLE "meta_partes" ADD CONSTRAINT "FK_d2adb67633fb714c586d91e5714" FOREIGN KEY ("meta_id") REFERENCES "metas"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "meta_partes" ADD CONSTRAINT "FK_1b46f2b0a1216c8a8edbe6ff339" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "meta_partes" DROP CONSTRAINT "FK_1b46f2b0a1216c8a8edbe6ff339"`);
        await queryRunner.query(`ALTER TABLE "meta_partes" DROP CONSTRAINT "FK_d2adb67633fb714c586d91e5714"`);
        await queryRunner.query(`DROP TABLE "meta_partes"`);
    }

}
