import { AccountStatus } from '../../domain/enums/account-status.enum';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../../domain/exceptions/account-already-exists.exception';
import { CoachRequiresSignupException } from '../../domain/exceptions/coach-requires-signup.exception';
import { makeAccount } from '../../testing/account.fixture';
import { FakeAccountRepository } from '../../testing/fake-account.repository';
import type { IPasswordHasherPort } from '../ports/password-hasher.port';
import type { ITemporaryPasswordGeneratorPort } from '../ports/temporary-password-generator.port';
import { CreateAccountUseCase } from './create-account.use-case';

const hasher = (): IPasswordHasherPort => ({
  hash: jest.fn((plain: string) => Promise.resolve(`hash(${plain})`)),
  compare: jest.fn(() => Promise.resolve(true)),
});

const generator: ITemporaryPasswordGeneratorPort = {
  generate: () => 'Fdff$Tigre4827',
};

const signup = { email: 'athlete@fdff.test' };

const create = (repo = new FakeAccountRepository()) =>
  new CreateAccountUseCase(repo, hasher(), generator);

describe('CreateAccountUseCase (admin-provisioned)', () => {
  it.each([UserRoles.ADMIN, UserRoles.JUDGE, UserRoles.ATHLETE])(
    'creates an ACTIVE %s',
    async (role) => {
      const { account } = await create().execute({ ...signup, role });

      expect(account.role).toBe(role);
      expect(account.status).toBe(AccountStatus.ACTIVE);
      expect(account.isActive()).toBe(true);
    },
  );

  it('refuses a COACH, which needs the display name only coach signup collects', async () => {
    const repo = new FakeAccountRepository();

    await expect(
      create(repo).execute({ ...signup, role: UserRoles.COACH }),
    ).rejects.toThrow(CoachRequiresSignupException);
    expect(await repo.findByEmail(signup.email)).toBeNull();
  });

  it('stores the email trimmed and lowercase', async () => {
    const { account } = await create().execute({
      email: ' Judge@FDFF.test',
      role: UserRoles.JUDGE,
    });

    expect(account.email).toBe('judge@fdff.test');
  });

  it('treats a differently-cased email as a duplicate', async () => {
    const repo = new FakeAccountRepository([
      makeAccount({ email: 'athlete@fdff.test' }),
    ]);

    await expect(
      create(repo).execute({
        email: 'Athlete@FDFF.test',
        role: UserRoles.JUDGE,
      }),
    ).rejects.toThrow(AccountAlreadyExistsException);
  });

  it('rejects a duplicate email', async () => {
    const repo = new FakeAccountRepository([
      makeAccount({ email: signup.email }),
    ]);

    await expect(
      create(repo).execute({ ...signup, role: UserRoles.JUDGE }),
    ).rejects.toThrow(AccountAlreadyExistsException);
  });

  it('issues a temporary password that never expires, stored only as a hash', async () => {
    const { account, temporaryPassword } = await create().execute({
      ...signup,
      role: UserRoles.JUDGE,
    });

    expect(temporaryPassword).toBe('Fdff$Tigre4827');
    expect(account.temporaryPasswordHash).toBe('hash(Fdff$Tigre4827)');
    expect(account.temporaryPasswordExpiresAt).toBeNull();
    expect(account.hasLiveTemporaryPassword(new Date())).toBe(true);
  });

  it('gives the real password a random value nobody is told', async () => {
    const { account } = await create().execute({
      ...signup,
      role: UserRoles.JUDGE,
    });

    expect(account.passwordHash).not.toBe('hash(Fdff$Tigre4827)');
    expect(account.passwordHash).toMatch(/^hash\(.{40,}\)$/);
  });

  it('persists the account it returns', async () => {
    const repo = new FakeAccountRepository();

    const { account } = await create(repo).execute({
      ...signup,
      role: UserRoles.JUDGE,
    });

    expect((await repo.findById(account.id))?.email).toBe(signup.email);
  });
});
