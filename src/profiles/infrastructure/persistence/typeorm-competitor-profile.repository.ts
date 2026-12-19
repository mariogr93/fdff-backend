import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { ICompetitorProfileRepository } from '../../application/ports/competitor-profile.repository';
import { ProfileAuditEntry } from '../../application/ports/profile.repository';
import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { CoachNotAvailableException } from '../../domain/exceptions/coach-not-available.exception';
import { ProfileRequiredException } from '../../domain/exceptions/profile-required.exception';
import {
  COMPETITOR_COACH_FK,
  COMPETITOR_PROFILE_FK,
  CompetitorProfileOrmEntity,
} from './competitor-profile.orm-entity';
import { ProfileAuditOrmEntity } from './profile-audit.orm-entity';

@Injectable()
export class TypeOrmCompetitorProfileRepository implements ICompetitorProfileRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async findByAccountId(accountId: string): Promise<CompetitorProfile | null> {
    const row = await this.dataSource
      .getRepository(CompetitorProfileOrmEntity)
      .findOneBy({ accountId });
    return row
      ? CompetitorProfile.restore({
          accountId: row.accountId,
          heightCm: row.heightCm,
          weightKg: row.weightKg,
          coachAccountId: row.coachAccountId,
        })
      : null;
  }

  async save(
    profile: CompetitorProfile,
    audit: ProfileAuditEntry | null,
  ): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        // save() inserts or updates by primary key and keeps the timestamps.
        await manager.save(CompetitorProfileOrmEntity, {
          accountId: profile.accountId,
          heightCm: profile.heightCm,
          weightKg: profile.weightKg,
          coachAccountId: profile.coachAccountId,
        });
        if (audit) {
          await manager.insert(ProfileAuditOrmEntity, {
            id: randomUUID(),
            ...audit,
            changedFields: [...audit.changedFields],
          });
        }
      });
    } catch (error) {
      // 23503 = foreign_key_violation. Only code and constraint name are read.
      const driverError = (
        error as { driverError?: { code?: string; constraint?: string } }
      ).driverError;
      if (driverError?.code === '23503') {
        if (driverError.constraint === COMPETITOR_COACH_FK) {
          throw new CoachNotAvailableException();
        }
        if (driverError.constraint === COMPETITOR_PROFILE_FK) {
          throw new ProfileRequiredException();
        }
      }
      throw error;
    }
  }
}
