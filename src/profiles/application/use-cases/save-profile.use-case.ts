import { Inject, Injectable } from '@nestjs/common';
import { Gender } from '../../domain/enums/gender.enum';
import { Profile } from '../../domain/profile.model';
import {
  I_PROFILE_REPOSITORY,
  type IProfileRepository,
  type ProfileAuditEntry,
} from '../ports/profile.repository';

export interface SaveProfileCommand {
  /** The signed-in account making the change. */
  actorAccountId: string;
  /** Whose profile is saved: the actor's own, or any account for an admin. */
  accountId: string;
  cedula: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  birthdate: string;
  phone?: string | null;
}

/**
 * Creates or replaces a complete profile. Who may save whose profile is
 * decided by the controller's @Roles; this use case only decides what is
 * audited: a change made by someone other than the owner, naming the fields
 * that changed (backend-implications item 13).
 */
@Injectable()
export class SaveProfileUseCase {
  constructor(
    @Inject(I_PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
  ) {}

  async execute(command: SaveProfileCommand): Promise<Profile> {
    const { actorAccountId, ...input } = command;
    // Validated before any read, so bad input costs no query.
    const profile = Profile.create(input, new Date());

    let audit: ProfileAuditEntry | null = null;
    if (actorAccountId !== command.accountId) {
      const previous = await this.profiles.findByAccountId(command.accountId);
      const changedFields = profile.changedFields(previous);
      if (changedFields.length > 0) {
        audit = {
          actorAccountId,
          targetAccountId: command.accountId,
          changedFields,
        };
      }
    }

    await this.profiles.save(profile, audit);
    return profile;
  }
}
