import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Account } from '../../domain/account.model';
import { CoachProfile } from '../../domain/coach-profile.model';
import { AccountStatus } from '../../domain/enums/account-status.enum';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../../domain/exceptions/account-already-exists.exception';
import { normalizeEmail } from '../../domain/normalize-email';
import {
  I_ACCOUNT_REPOSITORY,
  type IAccountRepository,
} from '../ports/account.repository.interface';
import {
  I_COACH_REGISTRATION_REPOSITORY,
  type ICoachRegistrationRepository,
} from '../ports/coach-registration.repository';
import {
  I_PASSWORD_HASHER,
  type IPasswordHasherPort,
} from '../ports/password-hasher.port';

/**
 * Public coach signup. Like RegisterAccountUseCase there is no role field:
 * this use case can only produce a PENDING COACH, and the coach appears in the
 * athletes' selector only after an admin activates the account.
 */
export interface RegisterCoachCommand {
  email: string;
  plainPassword: string;
  displayName: string;
}

export interface RegisteredCoach {
  account: Account;
  profile: CoachProfile;
}

@Injectable()
export class RegisterCoachUseCase {
  constructor(
    @Inject(I_ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(I_COACH_REGISTRATION_REPOSITORY)
    private readonly coachRepo: ICoachRegistrationRepository,
    @Inject(I_PASSWORD_HASHER)
    private readonly passwordHasher: IPasswordHasherPort,
  ) {}

  async execute(command: RegisterCoachCommand): Promise<RegisteredCoach> {
    const id = randomUUID();
    // Validated before any lookup or hashing, so a bad name costs nothing.
    const profile = CoachProfile.create(id, command.displayName);

    const email = normalizeEmail(command.email);
    if (await this.accountRepo.findByEmail(email)) {
      throw new AccountAlreadyExistsException(email);
    }

    const account = new Account(
      id,
      email,
      await this.passwordHasher.hash(command.plainPassword),
      UserRoles.COACH,
      // An admin must activate the account before it can sign in.
      AccountStatus.PENDING,
    );

    await this.coachRepo.save(account, profile);

    return { account, profile };
  }
}
