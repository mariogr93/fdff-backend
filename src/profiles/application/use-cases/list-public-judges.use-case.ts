import { Inject, Injectable } from '@nestjs/common';
import {
  I_ACCOUNT_DIRECTORY,
  type IAccountDirectory,
} from '../ports/account-directory';
import {
  I_JUDGE_PROFILE_REPOSITORY,
  type IJudgeProfileRepository,
  type PublicJudge,
} from '../ports/judge-profile.repository';

export interface PublicJudgesPage {
  data: PublicJudge[];
  total: number;
  page: number;
  limit: number;
}

/** The public directory: ACTIVE judges who opted in and are not hidden. */
@Injectable()
export class ListPublicJudgesUseCase {
  constructor(
    @Inject(I_JUDGE_PROFILE_REPOSITORY)
    private readonly judges: IJudgeProfileRepository,
    @Inject(I_ACCOUNT_DIRECTORY)
    private readonly directory: IAccountDirectory,
  ) {}

  async execute(query: {
    page: number;
    limit: number;
  }): Promise<PublicJudgesPage> {
    const activeIds = await this.directory.listActiveJudgeIds();
    const { rows, total } = await this.judges.listPublic(
      activeIds,
      query.page,
      query.limit,
    );
    return { data: rows, total, page: query.page, limit: query.limit };
  }
}
