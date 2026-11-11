import { CoachProfile } from './coach-profile.model';
import { InvalidCoachDisplayNameException } from './exceptions/invalid-coach-display-name.exception';

const ACCOUNT_ID = '11111111-1111-4111-8111-111111111111';

describe('CoachProfile', () => {
  it('keeps the account id and the display name', () => {
    const profile = CoachProfile.create(ACCOUNT_ID, 'Gym Iron Santo Domingo');

    expect(profile.accountId).toBe(ACCOUNT_ID);
    expect(profile.displayName).toBe('Gym Iron Santo Domingo');
  });

  it('trims the display name', () => {
    expect(CoachProfile.create(ACCOUNT_ID, '  Iron Gym  ').displayName).toBe(
      'Iron Gym',
    );
  });

  it.each([
    ['empty', ''],
    ['only spaces', '    '],
    ['one character after trimming', ' A '],
    ['81 characters', 'x'.repeat(81)],
  ])('refuses a name that is %s', (_label, name) => {
    expect(() => CoachProfile.create(ACCOUNT_ID, name)).toThrow(
      InvalidCoachDisplayNameException,
    );
  });

  it.each([
    ['2 characters', 'AB'],
    ['80 characters', 'x'.repeat(80)],
    ['80 characters once trimmed', ` ${'x'.repeat(80)} `],
  ])('accepts a name of %s', (_label, name) => {
    expect(() => CoachProfile.create(ACCOUNT_ID, name)).not.toThrow();
  });
});
