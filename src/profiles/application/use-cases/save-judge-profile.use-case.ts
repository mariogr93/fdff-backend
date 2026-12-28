import { Inject, Injectable } from '@nestjs/common';
import { ProfileRequiredException } from '../../domain/exceptions/profile-required.exception';
import { JudgeProfile } from '../../domain/judge-profile.model';
import { judgeSlug } from '../../domain/judge-slug';
import {
  I_JUDGE_PROFILE_REPOSITORY,
  type IJudgeProfileRepository,
  type JudgeProfileRecord,
} from '../ports/judge-profile.repository';
import {
  I_PROFILE_REPOSITORY,
  type IProfileRepository,
} from '../ports/profile.repository';

export interface SaveJudgeProfileCommand {
  /** The signed-in judge: judges write only their own data. */
  accountId: string;
  judgeSinceYear?: number | null;
  bio?: string | null;
  showInPublicDirectory: boolean;
}

/**
 * Creates or replaces a judge's own data. The account profile must exist
 * first: the public name and address come from it.
 */
@Injectable()
export class SaveJudgeProfileUseCase {
  constructor(
    @Inject(I_JUDGE_PROFILE_REPOSITORY)
    private readonly judges: IJudgeProfileRepository,
    @Inject(I_PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
  ) {}

  async execute(command: SaveJudgeProfileCommand): Promise<JudgeProfileRecord> {
    // Validated before any read, so bad input costs no query.
    const judge = JudgeProfile.create(command, new Date().getUTCFullYear());

    const profile = await this.profiles.findByAccountId(command.accountId);
    if (!profile) throw new ProfileRequiredException();
    const slug = judgeSlug(profile.firstName, profile.lastName);
    const previous = await this.judges.findByAccountId(command.accountId);

    await this.judges.save(judge, slug);
    return { judge, slug, hiddenByAdmin: previous?.hiddenByAdmin ?? false };
  }
}
