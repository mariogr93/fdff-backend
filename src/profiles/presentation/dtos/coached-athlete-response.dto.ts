import { AccountStatus } from '../../../iam/domain/enums/account-status.enum';

export class CoachedAthleteResponseDto {
  accountId: string;
  email: string;
  firstName: string;
  lastName: string;
  status: AccountStatus;
}
