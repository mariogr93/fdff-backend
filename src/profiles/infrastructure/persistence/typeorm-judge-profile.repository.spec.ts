import type { DataSource } from 'typeorm';
import { JudgeNameTakenException } from '../../domain/exceptions/judge-name-taken.exception';
import { ProfileRequiredException } from '../../domain/exceptions/profile-required.exception';
import { JudgeProfile } from '../../domain/judge-profile.model';
import {
  JUDGE_PROFILE_FK,
  JUDGE_SLUG_CONSTRAINT,
} from './judge-profile.orm-entity';
import { TypeOrmJudgeProfileRepository } from './typeorm-judge-profile.repository';

const judge = JudgeProfile.restore({
  accountId: 'judge-id',
  judgeSinceYear: 2010,
  bio: null,
  showInPublicDirectory: true,
});

const dbError = (code: string, constraint: string) =>
  Object.assign(new Error('query failed'), {
    driverError: { code, constraint },
  });

/** The DataSource is a stub: no database. */
const setup = (saveError?: Error) => {
  const save = jest.fn(() =>
    saveError ? Promise.reject(saveError) : Promise.resolve({}),
  );
  const createQueryBuilder = jest.fn();
  const dataSource = {
    getRepository: () => ({ save, createQueryBuilder }),
  } as unknown as DataSource;
  return {
    save,
    createQueryBuilder,
    repo: new TypeOrmJudgeProfileRepository(dataSource),
  };
};

describe('TypeOrmJudgeProfileRepository', () => {
  it('saves the judge’s own columns and never the admin block', async () => {
    const { repo, save } = setup();

    await repo.save(judge, 'ana-perez');

    expect(save).toHaveBeenCalledWith({
      accountId: 'judge-id',
      slug: 'ana-perez',
      judgeSinceYear: 2010,
      bio: null,
      showInPublicDirectory: true,
    });
  });

  it.each([
    ['23505', JUDGE_SLUG_CONSTRAINT, JudgeNameTakenException],
    ['23503', JUDGE_PROFILE_FK, ProfileRequiredException],
  ])('maps violation %s of %s', async (code, constraint, expected) => {
    const { repo } = setup(dbError(code, constraint));

    await expect(repo.save(judge, 'ana-perez')).rejects.toBeInstanceOf(
      expected,
    );
  });

  it('rethrows any other error unchanged', async () => {
    const error = dbError('23505', 'PK_judge_profiles');
    const { repo } = setup(error);

    await expect(repo.save(judge, 'ana-perez')).rejects.toBe(error);
  });

  it('runs no query for an empty id list', async () => {
    const { repo, createQueryBuilder } = setup();

    await expect(repo.listPublic([], 1, 20)).resolves.toEqual({
      rows: [],
      total: 0,
    });
    await expect(repo.findDirectoryStatus([])).resolves.toEqual([]);
    expect(createQueryBuilder).not.toHaveBeenCalled();
  });
});
