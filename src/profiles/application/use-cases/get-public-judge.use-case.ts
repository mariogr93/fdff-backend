import { Inject, Injectable } from '@nestjs/common';
import { AccountStatus } from '../../../iam/domain/enums/account-status.enum';
import { JudgeNotFoundException } from '../../domain/exceptions/judge-not-found.exception';
import { isJudgeSlug } from '../../domain/judge-slug';
import {
  I_ACCOUNT_DIRECTORY,
  type IAccountDirectory,
} from '../ports/account-directory';
import {
  I_JUDGE_PROFILE_REPOSITORY,
  type IJudgeProfileRepository,
  type PublicJudge,
} from '../ports/judge-profile.repository';

/**
 * One judge's public page. Unknown, not opted in, hidden and deactivated all
 * answer the same, so the answer reveals nothing.
 */
@Injectable()
export class GetPublicJudgeUseCase {
  constructor(
    @Inject(I_JUDGE_PROFILE_REPOSITORY)
    private readonly judges: IJudgeProfileRepository,
    @Inject(I_ACCOUNT_DIRECTORY)
    private readonly directory: IAccountDirectory,
  ) {}

  async execute(query: { slug: string }): Promise<PublicJudge> {
    const found = isJudgeSlug(query.slug)
      ? await this.judges.findPublicBySlug(query.slug)
      : null;
    if (!found) throw new JudgeNotFoundException();

    const [account] = await this.directory.findAccounts([found.accountId]);
    if (account?.status !== AccountStatus.ACTIVE) {
      throw new JudgeNotFoundException();
    }
    const { slug, firstName, lastName, judgeSinceYear, bio } = found;
    return { slug, firstName, lastName, judgeSinceYear, bio };
  }
}
