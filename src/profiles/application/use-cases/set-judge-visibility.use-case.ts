import { Inject, Injectable } from '@nestjs/common';
import { JudgeProfileNotFoundException } from '../../domain/exceptions/judge-profile-not-found.exception';
import {
  I_JUDGE_PROFILE_REPOSITORY,
  type IJudgeProfileRepository,
} from '../ports/judge-profile.repository';

export interface SetJudgeVisibilityCommand {
  /** The signed-in admin. */
  actorAccountId: string;
  accountId: string;
  hidden: boolean;
}

/**
 * An admin hides a judge from the public directory, or lifts that block. It
 * never publishes a judge who did not opt in: consent stays with the judge.
 */
@Injectable()
export class SetJudgeVisibilityUseCase {
  constructor(
    @Inject(I_JUDGE_PROFILE_REPOSITORY)
    private readonly judges: IJudgeProfileRepository,
  ) {}

  async execute(command: SetJudgeVisibilityCommand): Promise<void> {
    const record = await this.judges.findByAccountId(command.accountId);
    if (!record) throw new JudgeProfileNotFoundException();
    if (record.hiddenByAdmin === command.hidden) return;

    await this.judges.setHidden(command.accountId, command.hidden, {
      actorAccountId: command.actorAccountId,
      targetAccountId: command.accountId,
      changedFields: ['hiddenByAdmin'],
    });
  }
}
