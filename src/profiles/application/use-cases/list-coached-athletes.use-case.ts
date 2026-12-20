import { Inject, Injectable } from '@nestjs/common';
import { AccountStatus } from '../../../iam/domain/enums/account-status.enum';
import {
  I_ACCOUNT_DIRECTORY,
  type IAccountDirectory,
} from '../ports/account-directory';
import {
  I_COACHED_ATHLETE_REPOSITORY,
  type ICoachedAthleteRepository,
} from '../ports/coached-athlete.repository';

export interface CoachedAthleteView {
  accountId: string;
  email: string;
  firstName: string;
  lastName: string;
  status: AccountStatus;
}

/** The athletes whose current coach is the caller, by last then first name. */
@Injectable()
export class ListCoachedAthletesUseCase {
  constructor(
    @Inject(I_ACCOUNT_DIRECTORY)
    private readonly directory: IAccountDirectory,
    @Inject(I_COACHED_ATHLETE_REPOSITORY)
    private readonly coached: ICoachedAthleteRepository,
  ) {}

  async execute(coachAccountId: string): Promise<CoachedAthleteView[]> {
    const rows = await this.coached.listByCoach(coachAccountId);
    const accounts = await this.directory.findAccounts(
      rows.map((row) => row.accountId),
    );
    const byId = new Map(
      accounts.map((account) => [account.accountId, account]),
    );
    return rows.flatMap((row) => {
      const account = byId.get(row.accountId);
      return account
        ? [
            {
              accountId: row.accountId,
              email: account.email,
              firstName: row.firstName,
              lastName: row.lastName,
              status: account.status,
            },
          ]
        : [];
    });
  }
}
