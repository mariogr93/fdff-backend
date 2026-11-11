import { AccountStatus } from '../../domain/enums/account-status.enum';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../../domain/exceptions/account-already-exists.exception';
import { CoachDisplayNameTakenException } from '../../domain/exceptions/coach-display-name-taken.exception';
import { InvalidCoachDisplayNameException } from '../../domain/exceptions/invalid-coach-display-name.exception';
import { makeAccount } from '../../testing/account.fixture';
import { FakeAccountRepository } from '../../testing/fake-account.repository';
import { FakeCoachRegistrationRepository } from '../../testing/fake-coach-registration.repository';
import { RegisterCoachUseCase } from './register-coach.use-case';

const signup = {
  email: 'coach@fdff.test',
  plainPassword: 'Str0ng$pass',
  displayName: 'Iron Gym',
};

const setup = (seed = new FakeAccountRepository()) => {
  const coaches = new FakeCoachRegistrationRepository(seed);
  const hash = jest.fn(() => Promise.resolve('bcrypt-hash'));
  return {
    coaches,
    hash,
    useCase: new RegisterCoachUseCase(seed, coaches, {
      hash,
      compare: jest.fn(() => Promise.resolve(true)),
    }),
  };
};

describe('RegisterCoachUseCase (public coach signup)', () => {
  it('creates a PENDING COACH with its profile', async () => {
    const { useCase, coaches } = setup();

    const { account, profile } = await useCase.execute(signup);

    expect(account.role).toBe(UserRoles.COACH);
    expect(account.status).toBe(AccountStatus.PENDING);
    expect(account.isActive()).toBe(false);
    expect(profile.accountId).toBe(account.id);
    expect(profile.displayName).toBe('Iron Gym');
    expect(coaches.profiles.get(account.id)).toBe(profile);
    expect(await coaches.accounts.findById(account.id)).toBe(account);
  });

  it('has no way to express a role, so it cannot escalate', () => {
    const command: Parameters<RegisterCoachUseCase['execute']>[0] = signup;

    expect(Object.keys(command).sort()).toEqual([
      'displayName',
      'email',
      'plainPassword',
    ]);
  });

  it('hashes the password and never stores the plaintext', async () => {
    const { useCase, hash } = setup();

    const { account } = await useCase.execute(signup);

    expect(hash).toHaveBeenCalledWith('Str0ng$pass');
    expect(account.passwordHash).toBe('bcrypt-hash');
  });

  it('stores the email trimmed and lowercase and the name trimmed', async () => {
    const { account, profile } = await setup().useCase.execute({
      ...signup,
      email: '  Coach@FDFF.test ',
      displayName: '  Iron Gym ',
    });

    expect(account.email).toBe('coach@fdff.test');
    expect(profile.displayName).toBe('Iron Gym');
  });

  it('refuses an invalid display name before hashing or storing anything', async () => {
    const { useCase, coaches, hash } = setup();

    await expect(
      useCase.execute({ ...signup, displayName: ' ' }),
    ).rejects.toThrow(InvalidCoachDisplayNameException);
    expect(hash).not.toHaveBeenCalled();
    expect(await coaches.accounts.findByEmail(signup.email)).toBeNull();
  });

  it('rejects a taken email, whatever its case', async () => {
    const { useCase, coaches } = setup(
      new FakeAccountRepository([makeAccount({ email: signup.email })]),
    );

    await expect(
      useCase.execute({ ...signup, email: 'COACH@fdff.test' }),
    ).rejects.toThrow(AccountAlreadyExistsException);
    expect(coaches.profiles.size).toBe(0);
  });

  it('rejects a display name another coach uses, ignoring case', async () => {
    const { useCase, coaches } = setup();
    await useCase.execute(signup);

    await expect(
      useCase.execute({
        ...signup,
        email: 'other@fdff.test',
        displayName: 'IRON GYM',
      }),
    ).rejects.toThrow(CoachDisplayNameTakenException);
    expect(await coaches.accounts.findByEmail('other@fdff.test')).toBeNull();
  });

  it('lets only one of two simultaneous signups with one email win', async () => {
    const { useCase, coaches } = setup();

    const results = await Promise.allSettled([
      useCase.execute(signup),
      useCase.execute({ ...signup, displayName: 'Other Gym' }),
    ]);

    const rejected = results.filter((r) => r.status === 'rejected');
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(AccountAlreadyExistsException);
    expect(coaches.profiles.size).toBe(1);
  });
});
