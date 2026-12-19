import { makeAccount } from '../../testing/account.fixture';
import { FakeAccountRepository } from '../../testing/fake-account.repository';
import { FakeCoachDirectoryRepository } from '../../testing/fake-coach-directory.repository';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { FindAccountRoleUseCase } from './find-account-role.use-case';
import { FindCoachUseCase } from './find-coach.use-case';
import { ListActiveCoachesUseCase } from './list-active-coaches.use-case';

const coaches = [
  { accountId: 'c-2', displayName: 'Zeta Gym', isActive: true },
  { accountId: 'c-1', displayName: 'Alfa Gym', isActive: true },
  { accountId: 'c-3', displayName: 'Beta Gym', isActive: false },
];

describe('coach lookups', () => {
  const directory = new FakeCoachDirectoryRepository(coaches);

  it('lists only active coaches, by display name', async () => {
    const list = await new ListActiveCoachesUseCase(directory).execute();

    expect(list.map((coach) => coach.displayName)).toEqual([
      'Alfa Gym',
      'Zeta Gym',
    ]);
  });

  it('finds a coach in any status, or null', async () => {
    const find = new FindCoachUseCase(directory);

    expect((await find.execute('c-3'))?.isActive).toBe(false);
    expect(await find.execute('nobody')).toBeNull();
  });

  it('finds an account’s role, or null', async () => {
    const find = new FindAccountRoleUseCase(
      new FakeAccountRepository([
        makeAccount({ id: 'a-1', role: UserRoles.JUDGE }),
      ]),
    );

    expect(await find.execute('a-1')).toBe(UserRoles.JUDGE);
    expect(await find.execute('nobody')).toBeNull();
  });
});
