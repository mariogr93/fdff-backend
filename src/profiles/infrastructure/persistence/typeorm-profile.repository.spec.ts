import type { DataSource } from 'typeorm';
import { Gender } from '../../domain/enums/gender.enum';
import { CedulaAlreadyRegisteredException } from '../../domain/exceptions/cedula-already-registered.exception';
import { JudgeNameTakenException } from '../../domain/exceptions/judge-name-taken.exception';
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
import { TypeOrmProfileRepository } from './typeorm-profile.repository';

const row = {
  accountId: 'owner-id',
  cedula: '00112345678',
  firstName: 'Ana',
  lastName: 'Pérez',
  gender: Gender.FEMALE,
  birthdate: '1995-04-30',
  phone: null,
};
const profile = Profile.restore(row);
const audit = {
  actorAccountId: 'admin-id',
  targetAccountId: 'owner-id',
  changedFields: ['firstName' as const],
};

/** The shape TypeORM's QueryFailedError gives a Postgres error. */
const dbError = (code: string, constraint?: string) =>
  Object.assign(new Error('query failed'), {
    driverError: { code, constraint },
  });

/**
 * The database rules (unique cédula, account foreign key) are mapped to domain
 * exceptions here. CI runs no e2e tests, so this is the only CI check of that
 * mapping. The DataSource is a stub: no database.
 */
const setup = (saveError?: Error) => {
  const manager = {
    save: jest.fn(() =>
      saveError ? Promise.reject(saveError) : Promise.resolve({}),
    ),
    insert: jest.fn(() => Promise.resolve({})),
    update: jest.fn(() => Promise.resolve({})),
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
    repo: new TypeOrmProfileRepository(dataSource),
  };
};

describe('TypeOrmProfileRepository', () => {
  describe('findByAccountId', () => {
    it('rebuilds a stored row as a Profile', async () => {
      const { repo, findOneBy } = setup();
      findOneBy.mockResolvedValue(row);

      const found = await repo.findByAccountId('owner-id');

      expect(found?.cedula.value).toBe('00112345678');
      expect(found?.birthdate).toBe('1995-04-30');
      expect(found?.phone).toBeNull();
    });

    it('answers null when there is no row', async () => {
      await expect(setup().repo.findByAccountId('x')).resolves.toBeNull();
    });
  });

  describe('save', () => {
    it('writes the profile and no audit row when none is given', async () => {
      const { repo, manager } = setup();

      await repo.save(profile, null);

      expect(manager.save).toHaveBeenCalledWith(AccountProfileOrmEntity, row);
      expect(manager.insert).not.toHaveBeenCalled();
    });

    it('writes the audit row, with a fresh id, in the same transaction', async () => {
      const { repo, manager } = setup();

      await repo.save(profile, audit);

      expect(manager.insert).toHaveBeenCalledWith(
        ProfileAuditOrmEntity,
        expect.objectContaining({ ...audit, id: expect.any(String) as string }),
      );
    });

    it('maps the cédula unique violation to CedulaAlreadyRegistered', async () => {
      const { repo } = setup(dbError('23505', CEDULA_UNIQUE_CONSTRAINT));

      await expect(repo.save(profile, null)).rejects.toBeInstanceOf(
        CedulaAlreadyRegisteredException,
      );
    });

    it('rethrows any other unique violation unchanged', async () => {
      const error = dbError('23505', 'PK_account_profiles');
      const { repo } = setup(error);

      await expect(repo.save(profile, null)).rejects.toBe(error);
    });

    it('maps the account foreign-key violation to ProfileAccountNotFound', async () => {
      const { repo } = setup(dbError('23503'));

      await expect(repo.save(profile, audit)).rejects.toBeInstanceOf(
        ProfileAccountNotFoundException,
      );
    });

    it('moves the judge address only when one is given', async () => {
      const { repo, manager } = setup();

      await repo.save(profile, null);
      expect(manager.update).not.toHaveBeenCalled();

      await repo.save(profile, null, 'ana-perez');
      expect(manager.update).toHaveBeenCalledWith(
        JudgeProfileOrmEntity,
        { accountId: 'owner-id' },
        { slug: 'ana-perez' },
      );
    });

    it('maps the judge slug unique violation to JudgeNameTaken', async () => {
      const { repo } = setup(dbError('23505', JUDGE_SLUG_CONSTRAINT));

      await expect(repo.save(profile, null)).rejects.toBeInstanceOf(
        JudgeNameTakenException,
      );
    });

    it('rethrows an error that is not a database error', async () => {
      const error = new Error('connection lost');
      const { repo } = setup(error);

      await expect(repo.save(profile, null)).rejects.toBe(error);
    });
  });
});
