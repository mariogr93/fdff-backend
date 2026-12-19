import { UserRoles } from '../../iam/domain/enums/user-roles.enums';
import {
  CoachInfo,
  IAccountDirectory,
} from '../application/ports/account-directory';

/** In-memory IAccountDirectory. */
export class FakeAccountDirectory implements IAccountDirectory {
  constructor(
    private readonly roles = new Map<string, UserRoles>(),
    private readonly coaches: CoachInfo[] = [],
  ) {}

  findRole(accountId: string): Promise<UserRoles | null> {
    return Promise.resolve(this.roles.get(accountId) ?? null);
  }

  findCoach(accountId: string): Promise<CoachInfo | null> {
    return Promise.resolve(
      this.coaches.find((coach) => coach.accountId === accountId) ?? null,
    );
  }
}
