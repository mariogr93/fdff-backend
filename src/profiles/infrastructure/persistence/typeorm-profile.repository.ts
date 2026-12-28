import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import {
  IProfileRepository,
  ProfileAuditEntry,
} from '../../application/ports/profile.repository';
import { Cedula } from '../../domain/cedula';
import { JudgeNameTakenException } from '../../domain/exceptions/judge-name-taken.exception';
import { CedulaAlreadyRegisteredException } from '../../domain/exceptions/cedula-already-registered.exception';
import { ProfileAccountNotFoundException } from '../../domain/exceptions/profile-account-not-found.exception';
import { Profile } from '../../domain/profile.model';
import {
  AccountProfileOrmEntity,
  CEDULA_UNIQUE_CONSTRAINT,
} from './account-profile.orm-entity';
import {
  JUDGE_SLUG_CONSTRAINT,
  JudgeProfileOrmEntity,
} from './judge-profile.orm-entity';
import { ProfileAuditOrmEntity } from './profile-audit.orm-entity';

@Injectable()
export class TypeOrmProfileRepository implements IProfileRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async findByAccountId(accountId: string): Promise<Profile | null> {
    const row = await this.dataSource
      .getRepository(AccountProfileOrmEntity)
      .findOneBy({ accountId });
    return row
      ? Profile.restore({
          accountId: row.accountId,
          cedula: row.cedula,
          firstName: row.firstName,
          lastName: row.lastName,
          gender: row.gender,
          birthdate: row.birthdate,
          phone: row.phone,
        })
      : null;
  }

  async isCedulaTaken(cedula: Cedula): Promise<boolean> {
    return this.dataSource
      .getRepository(AccountProfileOrmEntity)
      .existsBy({ cedula: cedula.value });
  }

  async save(
    profile: Profile,
    audit: ProfileAuditEntry | null,
    judgeSlug?: string,
  ): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        // save() inserts or updates by primary key and keeps the timestamps.
        await manager.save(AccountProfileOrmEntity, {
          accountId: profile.accountId,
          cedula: profile.cedula.value,
          firstName: profile.firstName,
          lastName: profile.lastName,
          gender: profile.gender,
          birthdate: profile.birthdate,
          phone: profile.phone,
        });
        if (judgeSlug) {
          await manager.update(
            JudgeProfileOrmEntity,
            { accountId: profile.accountId },
            { slug: judgeSlug },
          );
        }
        if (audit) {
          await manager.insert(ProfileAuditOrmEntity, {
            id: randomUUID(),
            ...audit,
          });
        }
      });
    } catch (error) {
      // 23505 = unique_violation, 23503 = foreign_key_violation. Only the
      // constraint name and code are read: the error detail holds the cédula.
      const driverError = (
        error as { driverError?: { code?: string; constraint?: string } }
      ).driverError;
      if (
        driverError?.code === '23505' &&
        driverError.constraint === CEDULA_UNIQUE_CONSTRAINT
      ) {
        throw new CedulaAlreadyRegisteredException();
      }
      if (
        driverError?.code === '23505' &&
        driverError.constraint === JUDGE_SLUG_CONSTRAINT
      ) {
        throw new JudgeNameTakenException();
      }
      if (driverError?.code === '23503') {
        throw new ProfileAccountNotFoundException();
      }
      throw error;
    }
  }
}
