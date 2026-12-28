import { Gender } from '../../domain/enums/gender.enum';
import { CedulaAlreadyRegisteredException } from '../../domain/exceptions/cedula-already-registered.exception';
import { InvalidCedulaException } from '../../domain/exceptions/invalid-cedula.exception';
import { ProfileAccountNotFoundException } from '../../domain/exceptions/profile-account-not-found.exception';
import { JudgeProfile } from '../../domain/judge-profile.model';
import { Profile } from '../../domain/profile.model';
import { FakeJudgeProfileRepository } from '../../testing/fake-judge-profile.repository';
import { FakeProfileRepository } from '../../testing/fake-profile.repository';
import {
  SaveProfileUseCase,
  type SaveProfileCommand,
} from './save-profile.use-case';

const OWNER = 'owner-id';
const ADMIN = 'admin-id';
const OTHER = 'other-id';

const command = (
  overrides: Partial<SaveProfileCommand> = {},
): SaveProfileCommand => ({
  actorAccountId: OWNER,
  accountId: OWNER,
  cedula: '001-1234567-8',
  firstName: 'Ana',
  lastName: 'Pérez',
  gender: Gender.FEMALE,
  birthdate: '1995-04-30',
  ...overrides,
});

const setup = (seed: Profile[] = []) => {
  const repo = new FakeProfileRepository(seed, new Set([OWNER, ADMIN, OTHER]));
  const judges = new FakeJudgeProfileRepository(repo);
  return { repo, judges, useCase: new SaveProfileUseCase(repo, judges) };
};

describe('SaveProfileUseCase', () => {
  it('stores the owner’s profile, normalized, without an audit entry', async () => {
    const { repo, useCase } = setup();

    const profile = await useCase.execute(command());

    expect(profile.cedula.value).toBe('00112345678');
    expect(repo.profiles.get(OWNER)).toBe(profile);
    expect(repo.audits).toEqual([]);
  });

  it('replaces an existing profile', async () => {
    const { repo, useCase } = setup();
    await useCase.execute(command());

    await useCase.execute(command({ lastName: 'Pérez Gómez' }));

    expect(repo.profiles.get(OWNER)?.lastName).toBe('Pérez Gómez');
  });

  it('audits an admin edit, naming only the changed fields', async () => {
    const { repo, useCase } = setup();
    await useCase.execute(command());

    await useCase.execute(
      command({ actorAccountId: ADMIN, firstName: 'Ana María' }),
    );

    expect(repo.audits).toEqual([
      {
        actorAccountId: ADMIN,
        targetAccountId: OWNER,
        changedFields: ['firstName'],
      },
    ]);
  });

  it('audits every field when an admin creates someone else’s profile', async () => {
    const { repo, useCase } = setup();

    await useCase.execute(command({ actorAccountId: ADMIN }));

    expect(repo.audits[0].changedFields).toEqual([
      'cedula',
      'firstName',
      'lastName',
      'gender',
      'birthdate',
    ]);
  });

  it('writes no audit entry when an admin saves without changes', async () => {
    const { repo, useCase } = setup();
    await useCase.execute(command());

    await useCase.execute(command({ actorAccountId: ADMIN }));

    expect(repo.audits).toEqual([]);
  });

  it('refuses a cédula another account already uses', async () => {
    const { useCase } = setup();
    await useCase.execute(command());

    await expect(
      useCase.execute(command({ actorAccountId: OTHER, accountId: OTHER })),
    ).rejects.toBeInstanceOf(CedulaAlreadyRegisteredException);
  });

  it('refuses an account that does not exist', async () => {
    const { useCase } = setup();

    await expect(
      useCase.execute(command({ actorAccountId: ADMIN, accountId: 'nobody' })),
    ).rejects.toBeInstanceOf(ProfileAccountNotFoundException);
  });

  it('moves a judge’s public address with the name, and only a judge’s', async () => {
    const { repo, judges, useCase } = setup();
    await useCase.execute(command());
    expect(repo.slugUpdates).toEqual([]);
    await judges.save(
      JudgeProfile.restore({
        accountId: OWNER,
        showInPublicDirectory: false,
      }),
      'ana-perez',
    );

    await useCase.execute(command({ lastName: 'Pérez Gómez' }));

    expect(repo.slugUpdates).toEqual([
      { accountId: OWNER, slug: 'ana-perez-gomez' },
    ]);
  });

  it('validates before reading or writing anything', async () => {
    const { repo, useCase } = setup();
    const find = jest.spyOn(repo, 'findByAccountId');

    await expect(
      useCase.execute(command({ actorAccountId: ADMIN, cedula: '123' })),
    ).rejects.toBeInstanceOf(InvalidCedulaException);
    expect(find).not.toHaveBeenCalled();
    expect(repo.profiles.size).toBe(0);
  });
});
