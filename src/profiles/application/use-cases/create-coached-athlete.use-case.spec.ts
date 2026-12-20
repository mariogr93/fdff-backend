import { AccountAlreadyExistsException } from '../../../iam/domain/exceptions/account-already-exists.exception';
import { Gender } from '../../domain/enums/gender.enum';
import { CedulaAlreadyRegisteredException } from '../../domain/exceptions/cedula-already-registered.exception';
import { CoachNotAvailableException } from '../../domain/exceptions/coach-not-available.exception';
import { InvalidCedulaException } from '../../domain/exceptions/invalid-cedula.exception';
import { InvalidHeightException } from '../../domain/exceptions/invalid-height.exception';
import { Profile } from '../../domain/profile.model';
import { FakeAccountDirectory } from '../../testing/fake-account-directory';
import { FakeCoachedAthleteRepository } from '../../testing/fake-coached-athlete.repository';
import { FakeCompetitorProfileRepository } from '../../testing/fake-competitor-profile.repository';
import { FakeProfileRepository } from '../../testing/fake-profile.repository';
import {
  CreateCoachedAthleteUseCase,
  type CreateCoachedAthleteCommand,
} from './create-coached-athlete.use-case';

const COACH = 'coach-1';

const command = (
  overrides: Partial<CreateCoachedAthleteCommand> = {},
): CreateCoachedAthleteCommand => ({
  coachAccountId: COACH,
  email: 'Ana@Fdff.test',
  cedula: '001-1234567-8',
  firstName: 'Ana',
  lastName: 'Pérez',
  gender: Gender.FEMALE,
  birthdate: '1995-04-30',
  phone: null,
  heightCm: 170,
  weightKg: 62.5,
  ...overrides,
});

const setup = (options: { coachActive?: boolean; seed?: Profile[] } = {}) => {
  const profiles = new FakeProfileRepository(options.seed ?? []);
  const competitors = new FakeCompetitorProfileRepository();
  const coached = new FakeCoachedAthleteRepository(profiles, competitors);
  const directory = new FakeAccountDirectory(undefined, [
    {
      accountId: COACH,
      displayName: 'Gym Uno',
      isActive: options.coachActive ?? true,
    },
  ]);
  return {
    profiles,
    competitors,
    coached,
    directory,
    useCase: new CreateCoachedAthleteUseCase(directory, profiles, coached),
  };
};

describe('CreateCoachedAthleteUseCase', () => {
  it('creates the account, both profiles and one audit entry linked to the coach', async () => {
    const { useCase, profiles, competitors, directory } = setup();

    const result = await useCase.execute(command());

    expect(result.email).toBe('ana@fdff.test');
    expect(result.temporaryPassword).toBe('Fdff$Tigre4827');
    const profile = profiles.profiles.get(result.accountId);
    expect(profile?.cedula.value).toBe('00112345678');
    const competitor = competitors.profiles.get(result.accountId);
    expect(competitor?.coachAccountId).toBe(COACH);
    expect(competitor?.heightCm).toBe(170);
    expect(directory.accounts).toHaveLength(1);
    expect(profiles.audits).toHaveLength(1);
    expect(profiles.audits[0]).toMatchObject({
      actorAccountId: COACH,
      targetAccountId: result.accountId,
    });
    // Names fields only: no value, in particular no cédula or birthdate.
    expect(profiles.audits[0].changedFields).toEqual(
      expect.arrayContaining(['cedula', 'birthdate', 'coachAccountId']),
    );
    expect(JSON.stringify(profiles.audits)).not.toContain('00112345678');
  });

  it('refuses a coach that is not active, creating nothing', async () => {
    const { useCase, directory } = setup({ coachActive: false });

    await expect(useCase.execute(command())).rejects.toBeInstanceOf(
      CoachNotAvailableException,
    );
    expect(directory.accounts).toHaveLength(0);
  });

  it('refuses a cédula already registered, before creating the account', async () => {
    const taken = Profile.restore({
      accountId: 'other',
      cedula: '00112345678',
      firstName: 'Luis',
      lastName: 'Gómez',
      gender: Gender.MALE,
      birthdate: '1990-01-01',
    });
    const { useCase, directory } = setup({ seed: [taken] });

    await expect(useCase.execute(command())).rejects.toBeInstanceOf(
      CedulaAlreadyRegisteredException,
    );
    expect(directory.accounts).toHaveLength(0);
  });

  it.each([
    ['an invalid cédula', { cedula: '123' }, InvalidCedulaException],
    ['an invalid height', { heightCm: 50 }, InvalidHeightException],
  ])('rejects %s before any lookup', async (_label, overrides, error) => {
    const { useCase, directory } = setup();

    await expect(useCase.execute(command(overrides))).rejects.toBeInstanceOf(
      error,
    );
    expect(directory.accounts).toHaveLength(0);
  });

  it('refuses an email already registered', async () => {
    const { useCase } = setup();
    await useCase.execute(command());

    await expect(
      useCase.execute(command({ cedula: '001-7654321-0' })),
    ).rejects.toBeInstanceOf(AccountAlreadyExistsException);
  });

  it('discards the account when storing the profiles fails, and rethrows', async () => {
    const { useCase, coached, directory } = setup();
    const failure = new CedulaAlreadyRegisteredException();
    coached.failNextCreate = failure;

    await expect(useCase.execute(command())).rejects.toBe(failure);

    expect(directory.discarded).toHaveLength(1);
    expect(directory.accounts).toHaveLength(0);
  });
});
