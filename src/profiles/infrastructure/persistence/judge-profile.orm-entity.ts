import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

/** Named so the repositories can tell a taken name from other violations. */
export const JUDGE_SLUG_CONSTRAINT = 'UQ_judge_profiles_slug';
export const JUDGE_PROFILE_FK = 'FK_judge_profiles_account_profile';

/** One row per judge who saved judge data. */
@Entity('judge_profiles')
@Unique(JUDGE_SLUG_CONSTRAINT, ['slug'])
export class JudgeProfileOrmEntity {
  @PrimaryColumn({ name: 'account_id', type: 'uuid' })
  accountId: string;

  // The relation names the other entity as a string and exists only to declare
  // the foreign key, so migration:generate keeps it. Never load it.
  @OneToOne('AccountProfileOrmEntity', { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'account_id',
    foreignKeyConstraintName: JUDGE_PROFILE_FK,
  })
  accountProfile?: unknown;

  @Column({ type: 'varchar', length: 220 })
  slug: string;

  @Column({ name: 'judge_since_year', type: 'smallint', nullable: true })
  judgeSinceYear: number | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  bio: string | null;

  @Column({ name: 'show_in_public_directory', default: false })
  showInPublicDirectory: boolean;

  @Column({ name: 'hidden_by_admin', default: false })
  hiddenByAdmin: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
