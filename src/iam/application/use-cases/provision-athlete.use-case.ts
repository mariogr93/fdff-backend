import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Account } from '../../domain/account.model';
import { AccountStatus } from '../../domain/enums/account-status.enum';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../../domain/exceptions/account-already-exists.exception';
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

export interface ProvisionAthleteCommand {
  /** Chosen by the caller so it can validate the athlete's profile first. */
  accountId: string;
  email: string;
}

export interface ProvisionedAthlete {
  accountId: string;
  email: string;
  /** Shown once to whoever created the account. Never stored in plain text or logged. */
  temporaryPassword: string;
}

/**
 * Exported for the profiles slice: an ACTIVE coach creates an athlete
 * (profiles-and-coaches.md decisions 13 and 17). The account starts ACTIVE
 * with a temporary password that never expires and works for one sign-in,
 * which opens the restricted session. The real password is random and never
 * shown, so only the temporary one can open the account until it is changed.
 */
@Injectable()
export class ProvisionAthleteUseCase {
  constructor(
    @Inject(I_ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(I_PASSWORD_HASHER)
    private readonly passwordHasher: IPasswordHasherPort,
    @Inject(I_TEMPORARY_PASSWORD_GENERATOR)
    private readonly generator: ITemporaryPasswordGeneratorPort,
  ) {}

  async execute(command: ProvisionAthleteCommand): Promise<ProvisionedAthlete> {
    const email = normalizeEmail(command.email);
    if (await this.accountRepo.findByEmail(email)) {
      throw new AccountAlreadyExistsException(email);
    }

    const temporaryPassword = this.generator.generate();
    const [passwordHash, temporaryHash] = await Promise.all([
      this.passwordHasher.hash(randomBytes(32).toString('base64url')),
      this.passwordHasher.hash(temporaryPassword),
    ]);

    const account = new Account(
      command.accountId,
      email,
      passwordHash,
      UserRoles.ATHLETE,
      AccountStatus.ACTIVE,
    ).withTemporaryPassword(temporaryHash, null);

    // Throws AccountAlreadyExistsException if a concurrent request took the email.
    await this.accountRepo.save(account);

    return { accountId: account.id, email, temporaryPassword };
  }
}
