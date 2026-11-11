import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Hand-edited. TypeORM generated a rename / recreate / cast / drop of the
 * account_role enum; ADD VALUE does the same without rewriting the accounts
 * table. The unique index on lower(display_name) cannot be declared on the
 * entity, so it is written here.
 */
export class AddCoachRole1794346330440 implements MigrationInterface {
  name = 'AddCoachRole1794346330440';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."account_role" ADD VALUE IF NOT EXISTS 'COACH' BEFORE 'ATHLETE'`,
    );
    await queryRunner.query(
      `CREATE TABLE "coach_profiles" ("account_id" uuid NOT NULL, "display_name" character varying(80) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c7f2563f99dd33d4fa192b20e3e" PRIMARY KEY ("account_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "coach_profiles" ADD CONSTRAINT "FK_c7f2563f99dd33d4fa192b20e3e" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_coach_profiles_display_name_lower" ON "coach_profiles" (lower("display_name"))`,
    );
  }

  /**
   * Postgres cannot drop an enum value, so the type is rebuilt. COACH accounts
   * are deleted first (their profiles go with them): reverting loses them.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "coach_profiles"`);
    await queryRunner.query(`DELETE FROM "accounts" WHERE "role" = 'COACH'`);
    await queryRunner.query(
      `ALTER TYPE "public"."account_role" RENAME TO "account_role_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."account_role" AS ENUM('ADMIN', 'JUDGE', 'ATHLETE')`,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" ALTER COLUMN "role" TYPE "public"."account_role" USING "role"::"text"::"public"."account_role"`,
    );
    await queryRunner.query(`DROP TYPE "public"."account_role_old"`);
  }
}
