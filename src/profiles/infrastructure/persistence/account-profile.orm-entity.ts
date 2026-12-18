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
import { Gender } from '../../domain/enums/gender.enum';

/** Named so the repository can tell a taken cédula from other violations. */
export const CEDULA_UNIQUE_CONSTRAINT = 'UQ_account_profiles_cedula';

/**
 * One row per account whose profile is complete. Personal data: cédula,
 * birthdate and phone are never logged.
 */
@Entity('account_profiles')
@Unique(CEDULA_UNIQUE_CONSTRAINT, ['cedula'])
export class AccountProfileOrmEntity {
  @PrimaryColumn({ name: 'account_id', type: 'uuid' })
  accountId: string;

  // The relation names IAM's entity as a string, so this slice imports no other
  // slice's ORM class (ARCHITECTURE.md); it exists only to declare the foreign
  // key, so migration:generate keeps it. Never load it.
  @OneToOne('AccountOrmEntity', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'account_id' })
  account?: unknown;

  @Column({ length: 11 })
  cedula: string;

  @Column({ name: 'first_name', length: 100 })
  firstName: string;

  @Column({ name: 'last_name', length: 100 })
  lastName: string;

  @Column({ type: 'enum', enum: Gender, enumName: 'gender' })
  gender: Gender;

  /** TypeORM returns a `date` column as a 'YYYY-MM-DD' string. */
  @Column({ type: 'date' })
  birthdate: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
