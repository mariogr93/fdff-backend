import { Injectable } from '@nestjs/common';
import { FindAccountRoleUseCase } from '../../iam/application/use-cases/find-account-role.use-case';
import { FindCoachUseCase } from '../../iam/application/use-cases/find-coach.use-case';
import { UserRoles } from '../../iam/domain/enums/user-roles.enums';
import {
  CoachInfo,
  IAccountDirectory,
} from '../application/ports/account-directory';

/** Answers the profiles slice's questions through IAM's exported use cases. */
@Injectable()
export class IamAccountDirectory implements IAccountDirectory {
  constructor(
    private readonly findAccountRole: FindAccountRoleUseCase,
    private readonly findCoachUseCase: FindCoachUseCase,
  ) {}

  findRole(accountId: string): Promise<UserRoles | null> {
    return this.findAccountRole.execute(accountId);
  }

  findCoach(accountId: string): Promise<CoachInfo | null> {
    return this.findCoachUseCase.execute(accountId);
  }
}
