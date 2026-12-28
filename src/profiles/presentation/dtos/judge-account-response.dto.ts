import { AccountStatus } from '../../../iam/domain/enums/account-status.enum';

export class JudgeAccountResponseDto {
  accountId: string;
  email: string;
  status: AccountStatus;
  firstName: string | null;
  lastName: string | null;
  /** Only a judge with saved judge data can be hidden or shown. */
  hasJudgeData: boolean;
  showInPublicDirectory: boolean;
  hiddenByAdmin: boolean;
}

export class JudgeAccountsPageResponseDto {
  data: JudgeAccountResponseDto[];
  total: number;
  page: number;
  limit: number;
}
