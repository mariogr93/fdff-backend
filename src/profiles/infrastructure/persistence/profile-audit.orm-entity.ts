import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

/**
 * Who changed which fields of someone else's profile, and when. Field names
 * only, never values. No foreign keys on purpose: the history outlives the
 * accounts it names.
 */
@Entity('profile_audit')
@Index('IDX_profile_audit_target_account_id', ['targetAccountId'])
export class ProfileAuditOrmEntity {
  // Always supplied by the application (randomUUID), so no database default.
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'actor_account_id', type: 'uuid' })
  actorAccountId: string;

  @Column({ name: 'target_account_id', type: 'uuid' })
  targetAccountId: string;

  @Column({ name: 'changed_fields', type: 'text', array: true })
  changedFields: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
