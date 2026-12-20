import { AccountStatus } from '../../domain/enums/account-status.enum';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../../domain/exceptions/account-already-exists.exception';
import { makeAccount } from '../../testing/account.fixture';
import { FakeAccountRepository } from '../../testing/fake-account.repository';
import type { IPasswordHasherPort } from '../ports/password-hasher.port';
import type { ITemporaryPasswordGeneratorPort } from '../ports/temporary-password-generator.port';
import { ProvisionAthleteUseCase } from './provision-athlete.use-case';

const hasher = (): IPasswordHasherPort => ({
  hash: jest.fn((plain: string) => Promise.resolve(`hash(${plain})`)),
  compare: jest.fn(() => Promise.resolve(true)),
});
const generator: ITemporaryPasswordGeneratorPort = {
  generate: () => 'Fdff$Tigre4827',
};

const setup = (seed = [] as ReturnType<typeof makeAccount>[]) => {
  const repo = new FakeAccountRepository(seed);
  return {
    repo,
    useCase: new ProvisionAthleteUseCase(repo, hasher(), generator),
  };
};

describe('ProvisionAthleteUseCase', () => {
  it('creates an ACTIVE athlete with a temporary password that never expires', async () => {
    const { repo, useCase } = setup();

    const result = await useCase.execute({
      accountId: 'new-id',
      email: '  Ana@Fdff.TEST ',
    });

    expect(result).toEqual({
      accountId: 'new-id',
      email: 'ana@fdff.test',
      temporaryPassword: 'Fdff$Tigre4827',
    });
    const stored = await repo.findById('new-id');
    expect(stored?.role).toBe(UserRoles.ATHLETE);
    expect(stored?.status).toBe(AccountStatus.ACTIVE);
    expect(stored?.temporaryPasswordHash).toBe('hash(Fdff$Tigre4827)');
    expect(stored?.temporaryPasswordExpiresAt).toBeNull();
    expect(stored?.hasLiveTemporaryPassword(new Date())).toBe(true);
  });

  it('gives the real password a random value nobody is told', async () => {
    const { repo, useCase } = setup();

    await useCase.execute({ accountId: 'new-id', email: 'ana@fdff.test' });

    const stored = await repo.findById('new-id');
    expect(stored?.passwordHash).not.toBe('hash(Fdff$Tigre4827)');
    expect(stored?.passwordHash).toMatch(/^hash\(.{40,}\)$/);
  });

  it('refuses an email that is already registered', async () => {
    const { useCase } = setup([makeAccount({ email: 'ana@fdff.test' })]);

    await expect(
      useCase.execute({ accountId: 'new-id', email: 'ANA@fdff.test' }),
    ).rejects.toBeInstanceOf(AccountAlreadyExistsException);
  });
});
