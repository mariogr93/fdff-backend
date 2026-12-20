import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import {
  CoachedAthleteRow,
  ICoachedAthleteRepository,
} from '../../application/ports/coached-athlete.repository';
import { ProfileAuditEntry } from '../../application/ports/profile.repository';
import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { CedulaAlreadyRegisteredException } from '../../domain/exceptions/cedula-already-registered.exception';
import { CoachNotAvailableException } from '../../domain/exceptions/coach-not-available.exception';
import { ProfileAccountNotFoundException } from '../../domain/exceptions/profile-account-not-found.exception';
import { Profile } from '../../domain/profile.model';
import {
  AccountProfileOrmEntity,
  CEDULA_UNIQUE_CONSTRAINT,
} from './account-profile.orm-entity';
import {
  COMPETITOR_COACH_FK,
  CompetitorProfileOrmEntity,
} from './competitor-profile.orm-entity';
import { ProfileAuditOrmEntity } from './profile-audit.orm-entity';

@Injectable()
export class TypeOrmCoachedAthleteRepository implements ICoachedAthleteRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async create(
    profile: Profile,
    competitor: CompetitorProfile,
    audit: ProfileAuditEntry,
  ): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.insert(AccountProfileOrmEntity, {
          accountId: profile.accountId,
          cedula: profile.cedula.value,
          firstName: profile.firstName,
          lastName: profile.lastName,
          gender: profile.gender,
          birthdate: profile.birthdate,
          phone: profile.phone,
        });
        await manager.insert(CompetitorProfileOrmEntity, {
          accountId: competitor.accountId,
          heightCm: competitor.heightCm,
          weightKg: competitor.weightKg,
          coachAccountId: competitor.coachAccountId,
        });
        await manager.insert(ProfileAuditOrmEntity, {
          id: randomUUID(),
          ...audit,
          changedFields: [...audit.changedFields],
        });
      });
    } catch (error) {
      // Only code and constraint name are read: the error detail holds the cédula.
      const driverError = (
        error as { driverError?: { code?: string; constraint?: string } }
      ).driverError;
      if (
        driverError?.code === '23505' &&
        driverError.constraint === CEDULA_UNIQUE_CONSTRAINT
      ) {
        throw new CedulaAlreadyRegisteredException();
      }
      if (driverError?.code === '23503') {
        if (driverError.constraint === COMPETITOR_COACH_FK) {
          throw new CoachNotAvailableException();
        }
        throw new ProfileAccountNotFoundException();
      }
      throw error;
    }
  }

  async listByCoach(coachAccountId: string): Promise<CoachedAthleteRow[]> {
    const rows = await this.dataSource
      .getRepository(CompetitorProfileOrmEntity)
      .createQueryBuilder('competitor')
      .innerJoin(
        AccountProfileOrmEntity,
        'profile',
        'profile.account_id = competitor.account_id',
      )
      .select('competitor.account_id', 'accountId')
      .addSelect('profile.first_name', 'firstName')
      .addSelect('profile.last_name', 'lastName')
      .where('competitor.coach_account_id = :coachAccountId', {
        coachAccountId,
      })
      .orderBy('profile.last_name', 'ASC')
      .addOrderBy('profile.first_name', 'ASC')
      .getRawMany<CoachedAthleteRow>();
    return rows;
  }
}
