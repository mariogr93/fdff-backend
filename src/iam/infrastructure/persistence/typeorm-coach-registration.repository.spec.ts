import { DataSource, EntityManager } from 'typeorm';
import { CoachProfile } from '../../domain/coach-profile.model';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../../domain/exceptions/account-already-exists.exception';
import { CoachDisplayNameTakenException } from '../../domain/exceptions/coach-display-name-taken.exception';
import { makeAccount } from '../../testing/account.fixture';
import { AccountOrmEntity } from './account.orm-entity';
import {
  COACH_DISPLAY_NAME_UNIQUE_INDEX,
  CoachProfileOrmEntity,
} from './coach-profile.orm-entity';
import { TypeOrmCoachRegistrationRepository } from './typeorm-coach-registration.repository';

/** Only the transaction shape and the Postgres error translation are tested
 *  here; the SQL itself needs a database (see test:e2e). */
const build = (insert: jest.Mock) =>
  new TypeOrmCoachRegistrationRepository({
    transaction: (work: (manager: EntityManager) => Promise<void>) =>
      work({ insert } as unknown as EntityManager),
  } as unknown as DataSource);

const coach = makeAccount({ role: UserRoles.COACH, email: 'coach@fdff.test' });
const profile = CoachProfile.create(coach.id, 'Iron Gym');

describe('TypeOrmCoachRegistrationRepository', () => {
  it('inserts the account, then the profile, in one transaction', async () => {
    const insert = jest.fn().mockResolvedValue(undefined);

    await build(insert).save(coach, profile);

    expect(insert).toHaveBeenNthCalledWith(
      1,
      AccountOrmEntity,
      expect.objectContaining({ id: coach.id, role: UserRoles.COACH }),
    );
    expect(insert).toHaveBeenNthCalledWith(2, CoachProfileOrmEntity, {
      accountId: coach.id,
      displayName: 'Iron Gym',
    });
  });

  it('turns a violation of the display-name index into CoachDisplayNameTakenException', async () => {
    const insert = jest.fn().mockRejectedValue({
      driverError: {
        code: '23505',
        constraint: COACH_DISPLAY_NAME_UNIQUE_INDEX,
      },
    });

    await expect(build(insert).save(coach, profile)).rejects.toBeInstanceOf(
      CoachDisplayNameTakenException,
    );
  });

  it('turns any other unique violation into AccountAlreadyExistsException', async () => {
    const insert = jest.fn().mockRejectedValue({
      driverError: { code: '23505', constraint: 'UQ_accounts_email' },
    });

    await expect(build(insert).save(coach, profile)).rejects.toBeInstanceOf(
      AccountAlreadyExistsException,
    );
  });

  it('rethrows any other database error untouched', async () => {
    const failure = { driverError: { code: '08006' } };
    const insert = jest.fn().mockRejectedValue(failure);

    await expect(build(insert).save(coach, profile)).rejects.toBe(failure);
  });
});
