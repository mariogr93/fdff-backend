import { makeAccount } from '../../testing/account.fixture';
import { FakeAccountRepository } from '../../testing/fake-account.repository';
import { DiscardProvisionedAccountUseCase } from './discard-provisioned-account.use-case';

describe('DiscardProvisionedAccountUseCase', () => {
  it('deletes an account that never signed in', async () => {
    const repo = new FakeAccountRepository([
      makeAccount({ id: 'a-1', temporaryPasswordHash: 'temp' }),
    ]);

    expect(
      await new DiscardProvisionedAccountUseCase(repo).execute('a-1'),
    ).toBe(true);
    expect(await repo.findById('a-1')).toBeNull();
  });

  it.each([
    ['used its temporary password', { temporaryPasswordUsedAt: new Date() }],
    ['has a session', { refreshTokenHash: 'r' }],
  ])('keeps an account that %s', async (_label, overrides) => {
    const repo = new FakeAccountRepository([
      makeAccount({ id: 'a-1', ...overrides }),
    ]);

    expect(
      await new DiscardProvisionedAccountUseCase(repo).execute('a-1'),
    ).toBe(false);
    expect(await repo.findById('a-1')).not.toBeNull();
  });

  it('does nothing for an unknown account', async () => {
    expect(
      await new DiscardProvisionedAccountUseCase(
        new FakeAccountRepository(),
      ).execute('nobody'),
    ).toBe(false);
  });
});
