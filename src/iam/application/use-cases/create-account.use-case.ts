import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../../domain/exceptions/account-already-exists.exception';
import { CoachRequiresSignupException } from '../../domain/exceptions/coach-requires-signup.exception';
import { normalizeEmail } from '../../domain/normalize-email';
import {
  I_ACCOUNT_REPOSITORY,
  type IAccountRepository,
} from '../ports/account.repository.interface';
import {
  I_PASSWORD_HASHER,
  type IPasswordHasherPort,
} from '../ports/password-hasher.port';
import {
  I_TEMPORARY_PASSWORD_GENERATOR,
  type ITemporaryPasswordGeneratorPort,
} from '../ports/temporary-password-generator.port';
import {
  provisionAccount,
  type ProvisionedAccount,
} from '../provision-account';

/**
 * Admin-provisioned accounts — judges, other admins, or an athlete entered on
 * someone's behalf. Only reachable behind JwtAuthGuard + @Roles(ADMIN); the
 * role is explicit here, unlike public self-signup. The admin never chooses a
 * password: see provisionAccount.
 */
export interface CreateAccountCommand {
  email: string;
  role: UserRoles;
}

@Injectable()
export class CreateAccountUseCase {
  constructor(
    @Inject(I_ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(I_PASSWORD_HASHER)
    private readonly passwordHasher: IPasswordHasherPort,
    @Inject(I_TEMPORARY_PASSWORD_GENERATOR)
    private readonly generator: ITemporaryPasswordGeneratorPort,
  ) {}

  async execute(command: CreateAccountCommand): Promise<ProvisionedAccount> {
    // A COACH without a coach profile would be missing from the athletes'
    // selector, so coaches come only from RegisterCoachUseCase.
    if (command.role === UserRoles.COACH) {
      throw new CoachRequiresSignupException();
    }

    const email = normalizeEmail(command.email);
    if (await this.accountRepo.findByEmail(email)) {
      throw new AccountAlreadyExistsException(email);
    }

    const provisioned = await provisionAccount(
      { id: randomUUID(), email, role: command.role },
      this.passwordHasher,
      this.generator,
    );

    await this.accountRepo.save(provisioned.account);

    return provisioned;
  }
}
