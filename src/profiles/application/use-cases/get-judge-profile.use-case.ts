import { Inject, Injectable } from '@nestjs/common';
import { JudgeProfileNotFoundException } from '../../domain/exceptions/judge-profile-not-found.exception';
import {
  I_JUDGE_PROFILE_REPOSITORY,
  type IJudgeProfileRepository,
  type JudgeProfileRecord,
} from '../ports/judge-profile.repository';

@Injectable()
export class GetJudgeProfileUseCase {
  constructor(
    @Inject(I_JUDGE_PROFILE_REPOSITORY)
    private readonly judges: IJudgeProfileRepository,
  ) {}

  async execute(command: { accountId: string }): Promise<JudgeProfileRecord> {
    const record = await this.judges.findByAccountId(command.accountId);
    if (!record) throw new JudgeProfileNotFoundException();
    return record;
  }
}
