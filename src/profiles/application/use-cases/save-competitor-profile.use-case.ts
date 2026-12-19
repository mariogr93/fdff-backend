import { Inject, Injectable } from '@nestjs/common';
import { UserRoles } from '../../../iam/domain/enums/user-roles.enums';
import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { CoachNotAvailableException } from '../../domain/exceptions/coach-not-available.exception';
import { NotAnAthleteException } from '../../domain/exceptions/not-an-athlete.exception';
import { ProfileAccountNotFoundException } from '../../domain/exceptions/profile-account-not-found.exception';
import { ProfileRequiredException } from '../../domain/exceptions/profile-required.exception';
import {
  I_ACCOUNT_DIRECTORY,
  type IAccountDirectory,
} from '../ports/account-directory';
import {
  I_COMPETITOR_PROFILE_REPOSITORY,
  type ICompetitorProfileRepository,
} from '../ports/competitor-profile.repository';
import {
  I_PROFILE_REPOSITORY,
  type IProfileRepository,
  type ProfileAuditEntry,
} from '../ports/profile.repository';
import type { CompetitorProfileView } from './competitor-profile.view';

export interface SaveCompetitorProfileCommand {
  /** The signed-in account making the change. */
  actorAccountId: string;
  /** Whose competitor profile is saved: the actor's own, or any athlete for an admin. */
  accountId: string;
  heightCm?: number | null;
  weightKg?: number | null;
  coachAccountId?: string | null;
}

/**
 * Creates or replaces an athlete's competitor profile. Rules: only an athlete
 * has one, the account profile must exist first, and a coach must be ACTIVE
 * when it is set or changed (a link to a coach deactivated later is kept).
 * A change made by someone other than the owner is audited by field name.
 */
@Injectable()
export class SaveCompetitorProfileUseCase {
  constructor(
    @Inject(I_COMPETITOR_PROFILE_REPOSITORY)
    private readonly competitors: ICompetitorProfileRepository,
    @Inject(I_PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
    @Inject(I_ACCOUNT_DIRECTORY)
    private readonly directory: IAccountDirectory,
  ) {}

  async execute(
    command: SaveCompetitorProfileCommand,
  ): Promise<CompetitorProfileView> {
    const { actorAccountId, ...input } = command;
    // Validated before any read, so bad input costs no query.
    const profile = CompetitorProfile.create(input);

    const role = await this.directory.findRole(command.accountId);
    if (role === null) throw new ProfileAccountNotFoundException();
    if (role !== UserRoles.ATHLETE) throw new NotAnAthleteException();
    if (!(await this.profiles.findByAccountId(command.accountId))) {
      throw new ProfileRequiredException();
    }

    const previous = await this.competitors.findByAccountId(command.accountId);
    const coach = profile.coachAccountId
      ? await this.directory.findCoach(profile.coachAccountId)
      : null;
    const coachChanged =
      profile.coachAccountId !== null &&
      profile.coachAccountId !== previous?.coachAccountId;
    if (coachChanged && !coach?.isActive)
      throw new CoachNotAvailableException();

    let audit: ProfileAuditEntry | null = null;
    if (actorAccountId !== command.accountId) {
      const changedFields = profile.changedFields(previous);
      if (changedFields.length > 0) {
        audit = {
          actorAccountId,
          targetAccountId: command.accountId,
          changedFields,
        };
      }
    }

    await this.competitors.save(profile, audit);
    return { profile, coach };
  }
}
