import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Named so the repository can tell which foreign key a violation came from. */
export const COMPETITOR_PROFILE_FK = 'FK_competitor_profiles_account_profile';
export const COMPETITOR_COACH_FK = 'FK_competitor_profiles_coach';

/** weight_kg is numeric(4,1); the driver returns numeric as a string. */
const weightTransformer = {
  to: (value: number | null): number | null => value,
  from: (value: string | null): number | null =>
    value === null ? null : parseFloat(value),
};

/** One row per athlete who saved competitor details. Everything but the key is optional. */
@Entity('competitor_profiles')
@Index('IDX_competitor_profiles_coach_account_id', ['coachAccountId'])
export class CompetitorProfileOrmEntity {
  @PrimaryColumn({ name: 'account_id', type: 'uuid' })
  accountId: string;

  // Relations name the other entities as strings, so this slice imports no
  // other slice's ORM class; they exist only to declare the foreign keys.
  // Never load them.
  @OneToOne('AccountProfileOrmEntity', { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'account_id',
    foreignKeyConstraintName: COMPETITOR_PROFILE_FK,
  })
  accountProfile?: unknown;

  @Column({ name: 'height_cm', type: 'smallint', nullable: true })
  heightCm: number | null;

  @Column({
    name: 'weight_kg',
    type: 'numeric',
    precision: 4,
    scale: 1,
    nullable: true,
    transformer: weightTransformer,
  })
  weightKg: number | null;

  @Column({ name: 'coach_account_id', type: 'uuid', nullable: true })
  coachAccountId: string | null;

  @ManyToOne('AccountOrmEntity', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({
    name: 'coach_account_id',
    foreignKeyConstraintName: COMPETITOR_COACH_FK,
  })
  coach?: unknown;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
