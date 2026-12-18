import { Inject, Injectable } from '@nestjs/common';
import { ProfileNotFoundException } from '../../domain/exceptions/profile-not-found.exception';
import { Profile } from '../../domain/profile.model';
import {
  I_PROFILE_REPOSITORY,
  type IProfileRepository,
} from '../ports/profile.repository';

/** Who may read whose profile is decided by the controller's @Roles. */
@Injectable()
export class GetProfileUseCase {
  constructor(
    @Inject(I_PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
  ) {}

  async execute(command: { accountId: string }): Promise<Profile> {
    const profile = await this.profiles.findByAccountId(command.accountId);
    if (!profile) throw new ProfileNotFoundException();
    return profile;
  }
}
