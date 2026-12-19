import { UserRoles } from '../../../iam/domain/enums/user-roles.enums';
import { Gender } from '../../domain/enums/gender.enum';
import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { CoachNotAvailableException } from '../../domain/exceptions/coach-not-available.exception';
import { InvalidHeightException } from '../../domain/exceptions/invalid-height.exception';
import { NotAnAthleteException } from '../../domain/exceptions/not-an-athlete.exception';
import { ProfileAccountNotFoundException } from '../../domain/exceptions/profile-account-not-found.exception';
import { ProfileRequiredException } from '../../domain/exceptions/profile-required.exception';
import { Profile } from '../../domain/profile.model';
import { FakeAccountDirectory } from '../../testing/fake-account-directory';
import { FakeCompetitorProfileRepository } from '../../testing/fake-competitor-profile.repository';
import { FakeProfileRepository } from '../../testing/fake-profile.repository';
import type { CoachInfo } from '../ports/account-directory';
import {
  SaveCompetitorProfileUseCase,
  type SaveCompetitorProfileCommand,
} from './save-competitor-profile.use-case';

const ATHLETE = 'athlete-id';
const ADMIN = 'admin-id';
const JUDGE = 'judge-id';
const ACTIVE_COACH: CoachInfo = {
  accountId: 'coach-1',
  displayName: 'Gym Uno',
  isActive: true,
};
const INACTIVE_COACH: CoachInfo = {
  accountId: 'coach-2',
  displayName: 'Gym Dos',
  isActive: false,
};

const accountProfile = (accountId: string) =>
  Profile.restore({
    accountId,
    cedula: '00112345678',
    firstName: 'Ana',
    lastName: 'Pérez',
    gender: Gender.FEMALE,
    birthdate: '1995-04-30',
  });

const command = (
  overrides: Partial<SaveCompetitorProfileCommand> = {},
): SaveCompetitorProfileCommand => ({
  actorAccountId: ATHLETE,
  accountId: ATHLETE,
  heightCm: 170,
  weightKg: 62.5,
  ...overrides,
});

const setup = (options: { withAccountProfile?: boolean } = {}) => {
  const competitors = new FakeCompetitorProfileRepository();
  const profiles = new FakeProfileRepository(
    options.withAccountProfile === false ? [] : [accountProfile(ATHLETE)],
  );
  const directory = new FakeAccountDirectory(
    new Map([
      [ATHLETE, UserRoles.ATHLETE],
      [ADMIN, UserRoles.ADMIN],
      [JUDGE, UserRoles.JUDGE],
    ]),
    [ACTIVE_COACH, INACTIVE_COACH],
  );
  return {
    competitors,
    useCase: new SaveCompetitorProfileUseCase(competitors, profiles, directory),
  };
};

describe('SaveCompetitorProfileUseCase', () => {
  it('stores the athlete’s details without an audit entry', async () => {
    const { competitors, useCase } = setup();

    const { profile, coach } = await useCase.execute(command());

    expect(profile.heightCm).toBe(170);
    expect(coach).toBeNull();
    expect(competitors.profiles.get(ATHLETE)).toBe(profile);
    expect(competitors.audits).toEqual([]);
  });

  it('returns the coach’s public name when a coach is set', async () => {
    const { useCase } = setup();

    const { coach } = await useCase.execute(
      command({ coachAccountId: ACTIVE_COACH.accountId }),
    );

    expect(coach).toEqual(ACTIVE_COACH);
  });

  it('refuses an invalid height before reading anything', async () => {
    const { useCase } = setup();

    await expect(useCase.execute(command({ heightCm: 50 }))).rejects.toThrow(
      InvalidHeightException,
    );
  });

  it('refuses an account that does not exist', async () => {
    const { useCase } = setup();

    await expect(
      useCase.execute(command({ actorAccountId: ADMIN, accountId: 'nobody' })),
    ).rejects.toThrow(ProfileAccountNotFoundException);
  });

  it('refuses an account that is not an athlete', async () => {
    const { useCase } = setup();

    await expect(
      useCase.execute(command({ actorAccountId: ADMIN, accountId: JUDGE })),
    ).rejects.toThrow(NotAnAthleteException);
  });

  it('requires the account profile first', async () => {
    const { useCase } = setup({ withAccountProfile: false });

    await expect(useCase.execute(command())).rejects.toThrow(
      ProfileRequiredException,
    );
  });

  it('refuses a coach that does not exist', async () => {
    const { useCase } = setup();

    await expect(
      useCase.execute(command({ coachAccountId: 'ghost' })),
    ).rejects.toThrow(CoachNotAvailableException);
  });

  it('refuses a coach that is not active', async () => {
    const { useCase } = setup();

    await expect(
      useCase.execute(command({ coachAccountId: INACTIVE_COACH.accountId })),
    ).rejects.toThrow(CoachNotAvailableException);
  });

  it('keeps an unchanged link to a coach deactivated later', async () => {
    const { competitors, useCase } = setup();
    competitors.profiles.set(
      ATHLETE,
      CompetitorProfile.restore({
        accountId: ATHLETE,
        coachAccountId: INACTIVE_COACH.accountId,
      }),
    );

    const { coach } = await useCase.execute(
      command({ coachAccountId: INACTIVE_COACH.accountId, heightCm: 171 }),
    );

    expect(coach).toEqual(INACTIVE_COACH);
  });

  it('audits an admin edit, naming only the changed fields', async () => {
    const { competitors, useCase } = setup();
    await useCase.execute(command());

    await useCase.execute(command({ actorAccountId: ADMIN, heightCm: 171 }));

    expect(competitors.audits).toEqual([
      {
        actorAccountId: ADMIN,
        targetAccountId: ATHLETE,
        changedFields: ['heightCm'],
      },
    ]);
  });

  it('writes no audit entry when an admin changes nothing', async () => {
    const { competitors, useCase } = setup();
    await useCase.execute(command());

    await useCase.execute(command({ actorAccountId: ADMIN }));

    expect(competitors.audits).toEqual([]);
  });
});
