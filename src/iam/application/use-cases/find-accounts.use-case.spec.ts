import { AccountStatus } from '../../domain/enums/account-status.enum';
import { makeAccount } from '../../testing/account.fixture';
import { FakeAccountRepository } from '../../testing/fake-account.repository';
import { FindAccountsUseCase } from './find-accounts.use-case';

describe('FindAccountsUseCase', () => {
  const repo = new FakeAccountRepository([
    makeAccount({ id: 'a-1', email: 'a1@fdff.test' }),
    makeAccount({
      id: 'a-2',
      email: 'a2@fdff.test',
      status: AccountStatus.INACTIVE,
    }),
    makeAccount({ id: 'a-3', email: 'a3@fdff.test' }),
  ]);

  it('returns email and status, and no credentials, for the ids that exist', async () => {
    const found = await new FindAccountsUseCase(repo).execute([
      'a-1',
      'a-2',
      'x',
    ]);

    expect(found).toEqual([
      { accountId: 'a-1', email: 'a1@fdff.test', status: AccountStatus.ACTIVE },
      {
        accountId: 'a-2',
        email: 'a2@fdff.test',
        status: AccountStatus.INACTIVE,
      },
    ]);
  });

  it('returns nothing for no ids', async () => {
    expect(await new FindAccountsUseCase(repo).execute([])).toEqual([]);
  });
});
