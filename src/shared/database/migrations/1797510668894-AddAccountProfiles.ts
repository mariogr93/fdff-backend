import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAccountProfiles1797510668894 implements MigrationInterface {
  name = 'AddAccountProfiles1797510668894';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "profile_audit" ("id" uuid NOT NULL, "actor_account_id" uuid NOT NULL, "target_account_id" uuid NOT NULL, "changed_fields" text array NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_374a77cfea2fd143458e4e760ec" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_profile_audit_target_account_id" ON "profile_audit" ("target_account_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."gender" AS ENUM('MALE', 'FEMALE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "account_profiles" ("account_id" uuid NOT NULL, "cedula" character varying(11) NOT NULL, "first_name" character varying(100) NOT NULL, "last_name" character varying(100) NOT NULL, "gender" "public"."gender" NOT NULL, "birthdate" date NOT NULL, "phone" character varying(20), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_account_profiles_cedula" UNIQUE ("cedula"), CONSTRAINT "PK_4d94807e543ebde516e29ebfead" PRIMARY KEY ("account_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "account_profiles" ADD CONSTRAINT "FK_4d94807e543ebde516e29ebfead" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "account_profiles" DROP CONSTRAINT "FK_4d94807e543ebde516e29ebfead"`,
    );
    await queryRunner.query(`DROP TABLE "account_profiles"`);
    await queryRunner.query(`DROP TYPE "public"."gender"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_profile_audit_target_account_id"`,
    );
    await queryRunner.query(`DROP TABLE "profile_audit"`);
  }
}
