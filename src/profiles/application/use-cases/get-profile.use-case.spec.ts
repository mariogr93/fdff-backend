import { Gender } from '../../domain/enums/gender.enum';
import { ProfileNotFoundException } from '../../domain/exceptions/profile-not-found.exception';
import { Profile } from '../../domain/profile.model';
import { FakeProfileRepository } from '../../testing/fake-profile.repository';
import { GetProfileUseCase } from './get-profile.use-case';

describe('GetProfileUseCase', () => {
  const profile = Profile.restore({
    accountId: 'owner-id',
    cedula: '00112345678',
    firstName: 'Ana',
    lastName: 'Pérez',
    gender: Gender.FEMALE,
    birthdate: '1995-04-30',
  });

  it('returns the stored profile', async () => {
    const useCase = new GetProfileUseCase(new FakeProfileRepository([profile]));

    await expect(useCase.execute({ accountId: 'owner-id' })).resolves.toBe(
      profile,
    );
  });

  it('answers ProfileNotFound when there is no profile yet', async () => {
    const useCase = new GetProfileUseCase(new FakeProfileRepository());

    await expect(
      useCase.execute({ accountId: 'owner-id' }),
    ).rejects.toBeInstanceOf(ProfileNotFoundException);
  });
});
