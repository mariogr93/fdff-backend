import type { DataSource } from 'typeorm';
import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { CoachNotAvailableException } from '../../domain/exceptions/coach-not-available.exception';
import { ProfileRequiredException } from '../../domain/exceptions/profile-required.exception';
import {
  COMPETITOR_COACH_FK,
  COMPETITOR_PROFILE_FK,
  CompetitorProfileOrmEntity,
} from './competitor-profile.orm-entity';
import { ProfileAuditOrmEntity } from './profile-audit.orm-entity';
import { TypeOrmCompetitorProfileRepository } from './typeorm-competitor-profile.repository';

const row = {
  accountId: 'athlete-id',
  heightCm: 170,
  weightKg: 62.5,
  coachAccountId: 'coach-1',
};
const profile = CompetitorProfile.restore(row);
const audit = {
  actorAccountId: 'admin-id',
  targetAccountId: 'athlete-id',
  changedFields: ['heightCm'],
};

/** The shape TypeORM's QueryFailedError gives a Postgres error. */
const dbError = (code: string, constraint?: string) =>
  Object.assign(new Error('query failed'), {
    driverError: { code, constraint },
  });

/**
 * The foreign keys are mapped to domain exceptions here. CI runs no e2e tests,
 * so this is the only CI check of that mapping. The DataSource is a stub.
 */
const setup = (saveError?: Error) => {
  const manager = {
    save: jest.fn(() =>
      saveError ? Promise.reject(saveError) : Promise.resolve({}),
    ),
    insert: jest.fn(() => Promise.resolve({})),
  };
  const findOneBy = jest.fn<Promise<typeof row | null>, []>(() =>
    Promise.resolve(null),
  );
  const dataSource = {
    getRepository: () => ({ findOneBy }),
    transaction: (work: (m: typeof manager) => Promise<void>) => work(manager),
  } as unknown as DataSource;
  return {
    manager,
    findOneBy,
    repo: new TypeOrmCompetitorProfileRepository(dataSource),
  };
};

describe('TypeOrmCompetitorProfileRepository', () => {
  it('reads a stored profile', async () => {
    const { repo, findOneBy } = setup();
    findOneBy.mockResolvedValueOnce(row);

    expect(await repo.findByAccountId('athlete-id')).toEqual(profile);
  });

  it('returns null when nothing is stored', async () => {
    const { repo } = setup();

    expect(await repo.findByAccountId('athlete-id')).toBeNull();
  });

  it('saves the profile without an audit row for the owner', async () => {
    const { repo, manager } = setup();

    await repo.save(profile, null);

    expect(manager.save).toHaveBeenCalledWith(CompetitorProfileOrmEntity, row);
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('writes the audit row in the same transaction', async () => {
    const { repo, manager } = setup();

    await repo.save(profile, audit);

    expect(manager.insert).toHaveBeenCalledWith(
      ProfileAuditOrmEntity,
      expect.objectContaining({ ...audit, id: expect.any(String) as string }),
    );
  });

  it('maps a coach foreign key violation to CoachNotAvailable', async () => {
    const { repo } = setup(dbError('23503', COMPETITOR_COACH_FK));

    await expect(repo.save(profile, null)).rejects.toThrow(
      CoachNotAvailableException,
    );
  });

  it('maps an account profile foreign key violation to ProfileRequired', async () => {
    const { repo } = setup(dbError('23503', COMPETITOR_PROFILE_FK));

    await expect(repo.save(profile, null)).rejects.toThrow(
      ProfileRequiredException,
    );
  });

  it('rethrows any other database error', async () => {
    const error = dbError('08006');
    const { repo } = setup(error);

    await expect(repo.save(profile, null)).rejects.toBe(error);
  });
});
