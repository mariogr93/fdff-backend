import { AccountStatus } from '../../../iam/domain/enums/account-status.enum';
import { UserRoles } from '../../../iam/domain/enums/user-roles.enums';
import { Gender } from '../../domain/enums/gender.enum';
import { JudgeNameTakenException } from '../../domain/exceptions/judge-name-taken.exception';
import { JudgeNotFoundException } from '../../domain/exceptions/judge-not-found.exception';
import { JudgeProfileNotFoundException } from '../../domain/exceptions/judge-profile-not-found.exception';
import { ProfileRequiredException } from '../../domain/exceptions/profile-required.exception';
import { Profile } from '../../domain/profile.model';
import { FakeAccountDirectory } from '../../testing/fake-account-directory';
import { FakeJudgeProfileRepository } from '../../testing/fake-judge-profile.repository';
import { FakeProfileRepository } from '../../testing/fake-profile.repository';
import { GetJudgeProfileUseCase } from './get-judge-profile.use-case';
import { GetPublicJudgeUseCase } from './get-public-judge.use-case';
import { ListJudgeAccountsUseCase } from './list-judge-accounts.use-case';
import { ListPublicJudgesUseCase } from './list-public-judges.use-case';
import { SaveJudgeProfileUseCase } from './save-judge-profile.use-case';
import { SetJudgeVisibilityUseCase } from './set-judge-visibility.use-case';

const profile = (accountId: string, firstName: string, lastName: string) =>
  Profile.restore({
    accountId,
    cedula: '00112345678',
    firstName,
    lastName,
    gender: Gender.FEMALE,
    birthdate: '1990-01-01',
  });

const setup = () => {
  const profiles = new FakeProfileRepository([
    profile('ana', 'Ana', 'Pérez'),
    profile('other-ana', 'ana', 'Perez'),
    profile('luis', 'Luis', 'Báez'),
  ]);
  const judges = new FakeJudgeProfileRepository(profiles);
  const ids = ['ana', 'other-ana', 'luis', 'fresh'];
  const directory = new FakeAccountDirectory(
    new Map(ids.map((id) => [id, UserRoles.JUDGE])),
  );
  directory.accounts.push(
    ...ids.map((accountId) => ({
      accountId,
      email: `${accountId}@fdff.test`,
      status: AccountStatus.ACTIVE,
    })),
  );
  const save = new SaveJudgeProfileUseCase(judges, profiles);

  return {
    judges,
    directory,
    save,
    publish: (accountId: string) =>
      save.execute({ accountId, showInPublicDirectory: true }),
    get: new GetPublicJudgeUseCase(judges, directory),
    list: new ListPublicJudgesUseCase(judges, directory),
    visibility: new SetJudgeVisibilityUseCase(judges),
    accounts: new ListJudgeAccountsUseCase(judges, directory),
    own: new GetJudgeProfileUseCase(judges),
    deactivate: (accountId: string) => {
      const account = directory.accounts.find((a) => a.accountId === accountId);
      if (account) account.status = AccountStatus.INACTIVE;
    },
  };
};

const page = { page: 1, limit: 20 };

describe('judges directory use cases', () => {
  it('needs an account profile before judge data', async () => {
    const { publish } = setup();

    await expect(publish('fresh')).rejects.toBeInstanceOf(
      ProfileRequiredException,
    );
  });

  it('answers 404 for judge data never saved', async () => {
    await expect(
      setup().own.execute({ accountId: 'ana' }),
    ).rejects.toBeInstanceOf(JudgeProfileNotFoundException);
  });

  it('refuses a second judge with the same name, ignoring case and accents', async () => {
    const { publish } = setup();
    await publish('ana');

    await expect(publish('other-ana')).rejects.toBeInstanceOf(
      JudgeNameTakenException,
    );
  });

  it('publishes only opted-in judges, by last name, with no private fields', async () => {
    const { publish, save, list, get } = setup();
    await publish('ana');
    await publish('luis');
    await save.execute({ accountId: 'luis', showInPublicDirectory: false });

    const result = await list.execute(page);

    expect(result).toEqual({
      data: [
        {
          slug: 'ana-perez',
          firstName: 'Ana',
          lastName: 'Pérez',
          judgeSinceYear: null,
          bio: null,
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
    });
    await expect(get.execute({ slug: 'luis-baez' })).rejects.toBeInstanceOf(
      JudgeNotFoundException,
    );
  });

  it('orders by last name and pages', async () => {
    const { publish, list } = setup();
    await publish('ana');
    await publish('luis');

    const second = await list.execute({ page: 2, limit: 1 });

    expect(second.total).toBe(2);
    expect(second.data.map((judge) => judge.slug)).toEqual(['ana-perez']);
  });

  it('drops a deactivated judge from the list and the page', async () => {
    const { publish, list, get, deactivate } = setup();
    await publish('ana');
    await expect(get.execute({ slug: 'ana-perez' })).resolves.toMatchObject({
      firstName: 'Ana',
    });

    deactivate('ana');

    expect((await list.execute(page)).total).toBe(0);
    await expect(get.execute({ slug: 'ana-perez' })).rejects.toBeInstanceOf(
      JudgeNotFoundException,
    );
  });

  it('keeps a hidden judge hidden when the judge saves again, audited once', async () => {
    const { judges, publish, visibility, list, own } = setup();
    await publish('ana');
    const hide = {
      actorAccountId: 'admin',
      accountId: 'ana',
      hidden: true,
    };

    await visibility.execute(hide);
    await visibility.execute(hide);
    const saved = await publish('ana');

    expect(saved.hiddenByAdmin).toBe(true);
    expect((await own.execute({ accountId: 'ana' })).hiddenByAdmin).toBe(true);
    expect((await list.execute(page)).total).toBe(0);
    expect(judges.audits).toEqual([
      {
        actorAccountId: 'admin',
        targetAccountId: 'ana',
        changedFields: ['hiddenByAdmin'],
      },
    ]);
  });

  it('never publishes a judge by lifting a block', async () => {
    const { save, visibility, list } = setup();
    await save.execute({ accountId: 'ana', showInPublicDirectory: false });
    const command = { actorAccountId: 'admin', accountId: 'ana' };

    await visibility.execute({ ...command, hidden: true });
    await visibility.execute({ ...command, hidden: false });

    expect((await list.execute(page)).total).toBe(0);
  });

  it('cannot hide a judge without judge data', async () => {
    await expect(
      setup().visibility.execute({
        actorAccountId: 'admin',
        accountId: 'ana',
        hidden: true,
      }),
    ).rejects.toBeInstanceOf(JudgeProfileNotFoundException);
  });

  it('lists every judge account with its directory state', async () => {
    const { publish, accounts } = setup();
    await publish('ana');

    const result = await accounts.execute(page);

    expect(result.total).toBe(4);
    expect(result.data[0]).toEqual({
      accountId: 'ana',
      email: 'ana@fdff.test',
      status: AccountStatus.ACTIVE,
      firstName: 'Ana',
      lastName: 'Pérez',
      hasJudgeData: true,
      showInPublicDirectory: true,
      hiddenByAdmin: false,
    });
    expect(result.data[3]).toMatchObject({
      accountId: 'fresh',
      firstName: null,
      lastName: null,
      hasJudgeData: false,
    });
  });
});
