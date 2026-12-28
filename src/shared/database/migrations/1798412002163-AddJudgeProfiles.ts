import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddJudgeProfiles1798412002163 implements MigrationInterface {
  name = 'AddJudgeProfiles1798412002163';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "judge_profiles" ("account_id" uuid NOT NULL, "slug" character varying(220) NOT NULL, "judge_since_year" smallint, "bio" character varying(1000), "show_in_public_directory" boolean NOT NULL DEFAULT false, "hidden_by_admin" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_judge_profiles_slug" UNIQUE ("slug"), CONSTRAINT "PK_1aff162f38183073c554d79e9c9" PRIMARY KEY ("account_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "judge_profiles" ADD CONSTRAINT "FK_judge_profiles_account_profile" FOREIGN KEY ("account_id") REFERENCES "account_profiles"("account_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "judge_profiles" DROP CONSTRAINT "FK_judge_profiles_account_profile"`,
    );
    await queryRunner.query(`DROP TABLE "judge_profiles"`);
  }
}
