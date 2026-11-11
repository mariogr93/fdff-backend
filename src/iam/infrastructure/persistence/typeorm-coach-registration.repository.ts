import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ICoachRegistrationRepository } from '../../application/ports/coach-registration.repository';
import { Account } from '../../domain/account.model';
import { CoachProfile } from '../../domain/coach-profile.model';
import { AccountAlreadyExistsException } from '../../domain/exceptions/account-already-exists.exception';
import { CoachDisplayNameTakenException } from '../../domain/exceptions/coach-display-name-taken.exception';
import { toAccountOrm } from './account.mapper';
import { AccountOrmEntity } from './account.orm-entity';
import {
  COACH_DISPLAY_NAME_UNIQUE_INDEX,
  CoachProfileOrmEntity,
} from './coach-profile.orm-entity';

@Injectable()
export class TypeOrmCoachRegistrationRepository implements ICoachRegistrationRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async save(account: Account, profile: CoachProfile): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.insert(AccountOrmEntity, toAccountOrm(account));
        await manager.insert(CoachProfileOrmEntity, {
          accountId: profile.accountId,
          displayName: profile.displayName,
        });
      });
    } catch (error) {
      // 23505 = Postgres unique_violation. The constraint name says which of
      // the two unique values was taken; the ids are fresh UUIDs.
      const driverError = (
        error as { driverError?: { code?: string; constraint?: string } }
      ).driverError;
      if (driverError?.code === '23505') {
        if (driverError.constraint === COACH_DISPLAY_NAME_UNIQUE_INDEX) {
          throw new CoachDisplayNameTakenException();
        }
        throw new AccountAlreadyExistsException(account.email);
      }
      throw error;
    }
  }
}
