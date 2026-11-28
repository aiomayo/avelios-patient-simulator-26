import type { MigrationInterface, QueryRunner } from 'typeorm'

export class CreatePatients2026112800000 implements MigrationInterface {
  name = 'CreatePatients2026112800000'

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "patient" (
        "id" varchar PRIMARY KEY NOT NULL,
        "first_name" varchar NOT NULL,
        "last_name" varchar NOT NULL,
        "age" integer NOT NULL CHECK ("age" > 0),
        "sex" varchar NOT NULL CHECK ("sex" IN ('female', 'male')),
        "chattiness" real NOT NULL CHECK ("chattiness" BETWEEN -1 AND 1),
        "friendliness" real NOT NULL CHECK ("friendliness" BETWEEN -1 AND 1),
        "pain" real NOT NULL CHECK ("pain" BETWEEN -1 AND 1),
        "exaggeration" real NOT NULL CHECK ("exaggeration" BETWEEN -1 AND 1),
        "illness" varchar NOT NULL,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        "updated_at" datetime NOT NULL DEFAULT (datetime('now'))
      )
    `)
    await queryRunner.query('CREATE INDEX "IDX_patient_illness" ON "patient" ("illness")')
    await queryRunner.query(`
      CREATE TABLE "patient_fact" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "patient_id" varchar NOT NULL,
        "kind" varchar NOT NULL CHECK (
          "kind" IN ('pre-existing-condition', 'medication', 'information')
        ),
        "content" text NOT NULL,
        "transparency" real NOT NULL CHECK ("transparency" BETWEEN -1 AND 1),
        "importance" integer NOT NULL CHECK ("importance" IN (0, 1)),
        "position" integer NOT NULL CHECK ("position" >= 0),
        CONSTRAINT "FK_patient_fact_patient" FOREIGN KEY ("patient_id")
          REFERENCES "patient" ("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_patient_fact_position" UNIQUE ("patient_id", "kind", "position")
      )
    `)
    await queryRunner.query(
      'CREATE INDEX "IDX_patient_fact_patient_id" ON "patient_fact" ("patient_id")',
    )
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "IDX_patient_fact_patient_id"')
    await queryRunner.query('DROP TABLE "patient_fact"')
    await queryRunner.query('DROP INDEX "IDX_patient_illness"')
    await queryRunner.query('DROP TABLE "patient"')
  }
}
