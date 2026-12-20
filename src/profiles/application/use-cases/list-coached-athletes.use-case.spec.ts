import { AccountStatus } from '../../../iam/domain/enums/account-status.enum';
import { UserRoles } from '../../../iam/domain/enums/user-roles.enums';
import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { Gender } from '../../domain/enums/gender.enum';
import { Profile } from '../../domain/profile.model';
import { FakeAccountDirectory } from '../../testing/fake-account-directory';
import { FakeCoachedAthleteRepository } from '../../testing/fake-coached-athlete.repository';
import { FakeCompetitorProfileRepository } from '../../testing/fake-competitor-profile.repository';
import { FakeProfileRepository } from '../../testing/fake-profile.repository';
import { ListCoachedAthletesUseCase } from './list-coached-athletes.use-case';

const person = (
  accountId: string,
  firstName: string,
  lastName: string,
  cedula: string,
) =>
  Profile.restore({
    accountId,
    cedula,
    firstName,
    lastName,
    gender: Gender.MALE,
    birthdate: '1990-01-01',
  });

describe('ListCoachedAthletesUseCase', () => {
  it('lists only the coach’s athletes, by last then first name, with email and status', async () => {
    const profiles = new FakeProfileRepository([
      person('a-1', 'Zoe', 'Mora', '00100000001'),
      person('a-2', 'Ana', 'Mora', '00100000002'),
      person('a-3', 'Eva', 'Diaz', '00100000003'),
    ]);
    const competitors = new FakeCompetitorProfileRepository([
      CompetitorProfile.create({ accountId: 'a-1', coachAccountId: 'coach-1' }),
      CompetitorProfile.create({ accountId: 'a-2', coachAccountId: 'coach-1' }),
      CompetitorProfile.create({ accountId: 'a-3', coachAccountId: 'coach-2' }),
    ]);
    const directory = new FakeAccountDirectory(
      new Map([
        ['a-1', UserRoles.ATHLETE],
        ['a-2', UserRoles.ATHLETE],
      ]),
    );
    directory.accounts.push(
      {
        accountId: 'a-1',
        email: 'zoe@fdff.test',
        status: AccountStatus.ACTIVE,
      },
      {
        accountId: 'a-2',
        email: 'ana@fdff.test',
        status: AccountStatus.INACTIVE,
      },
    );

    const list = await new ListCoachedAthletesUseCase(
      directory,
      new FakeCoachedAthleteRepository(profiles, competitors),
    ).execute('coach-1');

    expect(list).toEqual([
      {
        accountId: 'a-2',
        email: 'ana@fdff.test',
        firstName: 'Ana',
        lastName: 'Mora',
        status: AccountStatus.INACTIVE,
      },
      {
        accountId: 'a-1',
        email: 'zoe@fdff.test',
        firstName: 'Zoe',
        lastName: 'Mora',
        status: AccountStatus.ACTIVE,
      },
    ]);
  });

  it('returns an empty list for a coach with no athletes', async () => {
    const list = await new ListCoachedAthletesUseCase(
      new FakeAccountDirectory(),
      new FakeCoachedAthleteRepository(
        new FakeProfileRepository(),
        new FakeCompetitorProfileRepository(),
      ),
    ).execute('coach-1');

    expect(list).toEqual([]);
  });
});
