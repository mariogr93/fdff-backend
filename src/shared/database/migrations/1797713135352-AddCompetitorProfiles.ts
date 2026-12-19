import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCompetitorProfiles1797713135352 implements MigrationInterface {
  name = 'AddCompetitorProfiles1797713135352';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "competitor_profiles" ("account_id" uuid NOT NULL, "height_cm" smallint, "weight_kg" numeric(4,1), "coach_account_id" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f2a599b0451529911144bf59550" PRIMARY KEY ("account_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_competitor_profiles_coach_account_id" ON "competitor_profiles" ("coach_account_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "competitor_profiles" ADD CONSTRAINT "FK_competitor_profiles_account_profile" FOREIGN KEY ("account_id") REFERENCES "account_profiles"("account_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "competitor_profiles" ADD CONSTRAINT "FK_competitor_profiles_coach" FOREIGN KEY ("coach_account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "competitor_profiles" DROP CONSTRAINT "FK_competitor_profiles_coach"`,
    );
    await queryRunner.query(
      `ALTER TABLE "competitor_profiles" DROP CONSTRAINT "FK_competitor_profiles_account_profile"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_competitor_profiles_coach_account_id"`,
    );
    await queryRunner.query(`DROP TABLE "competitor_profiles"`);
  }
}
