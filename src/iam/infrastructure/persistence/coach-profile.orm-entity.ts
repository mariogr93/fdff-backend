import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AccountOrmEntity } from './account.orm-entity';

/** Name of the unique index on lower(display_name); the repository maps its violation. */
export const COACH_DISPLAY_NAME_UNIQUE_INDEX =
  'UQ_coach_profiles_display_name_lower';

// TypeORM cannot declare an expression index, so the migration creates it and
// synchronize: false keeps migration:generate from dropping it.
@Index(COACH_DISPLAY_NAME_UNIQUE_INDEX, { synchronize: false })
@Entity('coach_profiles')
export class CoachProfileOrmEntity {
  @PrimaryColumn({ name: 'account_id', type: 'uuid' })
  accountId: string;

  @OneToOne(() => AccountOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'account_id' })
  account?: AccountOrmEntity;

  @Column({ name: 'display_name', length: 80 })
  displayName: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
