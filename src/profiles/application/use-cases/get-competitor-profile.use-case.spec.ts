import { UserRoles } from '../../../iam/domain/enums/user-roles.enums';
import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { CompetitorProfileNotFoundException } from '../../domain/exceptions/competitor-profile-not-found.exception';
import { FakeAccountDirectory } from '../../testing/fake-account-directory';
import { FakeCompetitorProfileRepository } from '../../testing/fake-competitor-profile.repository';
import { GetCompetitorProfileUseCase } from './get-competitor-profile.use-case';

const COACH = { accountId: 'coach-1', displayName: 'Gym Uno', isActive: true };

describe('GetCompetitorProfileUseCase', () => {
  const directory = new FakeAccountDirectory(
    new Map([['athlete-id', UserRoles.ATHLETE]]),
    [COACH],
  );

  it('returns the profile with its coach', async () => {
    const profile = CompetitorProfile.restore({
      accountId: 'athlete-id',
      heightCm: 170,
      coachAccountId: COACH.accountId,
    });
    const useCase = new GetCompetitorProfileUseCase(
      new FakeCompetitorProfileRepository([profile]),
      directory,
    );

    expect(await useCase.execute({ accountId: 'athlete-id' })).toEqual({
      profile,
      coach: COACH,
    });
  });

  it('returns no coach when none is set', async () => {
    const profile = CompetitorProfile.restore({ accountId: 'athlete-id' });
    const useCase = new GetCompetitorProfileUseCase(
      new FakeCompetitorProfileRepository([profile]),
      directory,
    );

    expect(
      (await useCase.execute({ accountId: 'athlete-id' })).coach,
    ).toBeNull();
  });

  it('answers not found until something is saved', async () => {
    const useCase = new GetCompetitorProfileUseCase(
      new FakeCompetitorProfileRepository(),
      directory,
    );

    await expect(useCase.execute({ accountId: 'athlete-id' })).rejects.toThrow(
      CompetitorProfileNotFoundException,
    );
  });
});
