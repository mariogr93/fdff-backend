import { CompetitorProfile } from './competitor-profile.model';
import { InvalidHeightException } from './exceptions/invalid-height.exception';
import { InvalidWeightException } from './exceptions/invalid-weight.exception';

const ID = 'athlete-id';
const COACH = 'coach-id';

describe('CompetitorProfile', () => {
  it('accepts an empty profile: every field is optional', () => {
    const profile = CompetitorProfile.create({ accountId: ID });

    expect(profile.heightCm).toBeNull();
    expect(profile.weightKg).toBeNull();
    expect(profile.coachAccountId).toBeNull();
  });

  it.each([100, 175, 250])('accepts a height of %i cm', (heightCm) => {
    expect(CompetitorProfile.create({ accountId: ID, heightCm }).heightCm).toBe(
      heightCm,
    );
  });

  it.each([99, 251, 175.5, Number.NaN])(
    'rejects a height of %p',
    (heightCm) => {
      expect(() =>
        CompetitorProfile.create({ accountId: ID, heightCm }),
      ).toThrow(InvalidHeightException);
    },
  );

  it.each([30, 82.5, 250])('accepts a weight of %p kg', (weightKg) => {
    expect(CompetitorProfile.create({ accountId: ID, weightKg }).weightKg).toBe(
      weightKg,
    );
  });

  it('rounds the weight to one decimal', () => {
    expect(
      CompetitorProfile.create({ accountId: ID, weightKg: 82.46 }).weightKg,
    ).toBe(82.5);
  });

  it.each([29.9, 250.1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects a weight of %p',
    (weightKg) => {
      expect(() =>
        CompetitorProfile.create({ accountId: ID, weightKg }),
      ).toThrow(InvalidWeightException);
    },
  );

  describe('changedFields', () => {
    const base = CompetitorProfile.create({
      accountId: ID,
      heightCm: 175,
      weightKg: 82,
      coachAccountId: COACH,
    });

    it('names every field that has a value when nothing was stored before', () => {
      expect(base.changedFields(null)).toEqual([
        'heightCm',
        'weightKg',
        'coachAccountId',
      ]);
    });

    it('names only the fields that differ', () => {
      const next = CompetitorProfile.create({
        accountId: ID,
        heightCm: 175,
        weightKg: 83,
        coachAccountId: null,
      });

      expect(next.changedFields(base)).toEqual(['weightKg', 'coachAccountId']);
    });

    it('is empty when nothing changed', () => {
      expect(base.changedFields(base)).toEqual([]);
    });
  });
});
