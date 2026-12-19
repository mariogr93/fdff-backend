import { Inject, Injectable } from '@nestjs/common';
import { CompetitorProfileNotFoundException } from '../../domain/exceptions/competitor-profile-not-found.exception';
import {
  I_ACCOUNT_DIRECTORY,
  type IAccountDirectory,
} from '../ports/account-directory';
import {
  I_COMPETITOR_PROFILE_REPOSITORY,
  type ICompetitorProfileRepository,
} from '../ports/competitor-profile.repository';
import type { CompetitorProfileView } from './competitor-profile.view';

/** Who may read whose competitor profile is decided by the controller's @Roles. */
@Injectable()
export class GetCompetitorProfileUseCase {
  constructor(
    @Inject(I_COMPETITOR_PROFILE_REPOSITORY)
    private readonly competitors: ICompetitorProfileRepository,
    @Inject(I_ACCOUNT_DIRECTORY)
    private readonly directory: IAccountDirectory,
  ) {}

  async execute(command: {
    accountId: string;
  }): Promise<CompetitorProfileView> {
    const profile = await this.competitors.findByAccountId(command.accountId);
    if (!profile) throw new CompetitorProfileNotFoundException();
    const coach = profile.coachAccountId
      ? await this.directory.findCoach(profile.coachAccountId)
      : null;
    return { profile, coach };
  }
}
