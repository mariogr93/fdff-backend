import { InvalidJudgeBioException } from './exceptions/invalid-judge-bio.exception';
import { InvalidJudgeSinceYearException } from './exceptions/invalid-judge-since-year.exception';
import { JudgeProfile } from './judge-profile.model';

const create = (input: { judgeSinceYear?: number | null; bio?: string }) =>
  JudgeProfile.create(
    { accountId: 'id', showInPublicDirectory: false, ...input },
    2026,
  );

describe('JudgeProfile', () => {
  it('leaves year and bio empty by default', () => {
    expect(create({})).toMatchObject({ judgeSinceYear: null, bio: null });
  });

  it.each([1950, 2026])('accepts the year %i', (year) => {
    expect(create({ judgeSinceYear: year }).judgeSinceYear).toBe(year);
  });

  it.each([1949, 2027, 2000.5])('refuses the year %d', (year) => {
    expect(() => create({ judgeSinceYear: year })).toThrow(
      InvalidJudgeSinceYearException,
    );
  });

  it('trims the bio and treats a blank one as none', () => {
    expect(create({ bio: '  Juez IFBB.  ' }).bio).toBe('Juez IFBB.');
    expect(create({ bio: '   ' }).bio).toBeNull();
  });

  it('allows 1000 characters of bio and no more', () => {
    expect(create({ bio: 'a'.repeat(1000) }).bio).toHaveLength(1000);
    expect(() => create({ bio: 'a'.repeat(1001) })).toThrow(
      InvalidJudgeBioException,
    );
  });
});
