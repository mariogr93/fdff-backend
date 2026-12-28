import { AccountStatus } from '../../domain/enums/account-status.enum';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { makeAccount } from '../../testing/account.fixture';
import { FakeAccountRepository } from '../../testing/fake-account.repository';
import { ListAccountsByRoleUseCase } from './list-accounts-by-role.use-case';
import { ListActiveAccountIdsUseCase } from './list-active-account-ids.use-case';

const repo = () =>
  new FakeAccountRepository([
    makeAccount({ id: 'judge', email: 'a@fdff.test', role: UserRoles.JUDGE }),
    makeAccount({
      id: 'off',
      email: 'b@fdff.test',
      role: UserRoles.JUDGE,
      status: AccountStatus.INACTIVE,
    }),
    makeAccount({ id: 'athlete', email: 'c@fdff.test' }),
  ]);

describe('account lists exported to other slices', () => {
  it('lists the ids of ACTIVE accounts with the role', async () => {
    await expect(
      new ListActiveAccountIdsUseCase(repo()).execute(UserRoles.JUDGE),
    ).resolves.toEqual(['judge']);
  });

  it('pages the accounts with the role in any status, without credentials', async () => {
    const page = await new ListAccountsByRoleUseCase(repo()).execute(
      UserRoles.JUDGE,
      1,
      10,
    );

    expect(page.total).toBe(2);
    expect(page.rows).toEqual([
      {
        accountId: 'judge',
        email: 'a@fdff.test',
        status: AccountStatus.ACTIVE,
      },
      {
        accountId: 'off',
        email: 'b@fdff.test',
        status: AccountStatus.INACTIVE,
      },
    ]);
  });
});
