import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { Gender } from '../../domain/enums/gender.enum';
import { CedulaAlreadyRegisteredException } from '../../domain/exceptions/cedula-already-registered.exception';
import { CoachNotAvailableException } from '../../domain/exceptions/coach-not-available.exception';
import { Profile } from '../../domain/profile.model';
import {
  I_ACCOUNT_DIRECTORY,
  type IAccountDirectory,
} from '../ports/account-directory';
import {
  I_COACHED_ATHLETE_REPOSITORY,
  type ICoachedAthleteRepository,
} from '../ports/coached-athlete.repository';
import {
  I_PROFILE_REPOSITORY,
  type IProfileRepository,
} from '../ports/profile.repository';

export interface CreateCoachedAthleteCommand {
  /** The signed-in coach: becomes the athlete's coach and the audit actor. */
  coachAccountId: string;
  email: string;
  cedula: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  birthdate: string;
  phone?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
}

export interface CreatedCoachedAthlete {
  accountId: string;
  email: string;
  /** Shown once. Never stored in plain text and never logged. */
  temporaryPassword: string;
}

/**
 * An ACTIVE coach creates an ATHLETE (profiles-and-coaches.md decisions 13,
 * 15 and 17): an ACTIVE account with a one-time temporary password, the
 * complete account profile, the competitor profile linked to the coach, and
 * one audit entry. Everything is validated before the account is created; if
 * storing the profiles still fails (a cédula race), the account is discarded.
 */
@Injectable()
export class CreateCoachedAthleteUseCase {
  constructor(
    @Inject(I_ACCOUNT_DIRECTORY)
    private readonly directory: IAccountDirectory,
    @Inject(I_PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
    @Inject(I_COACHED_ATHLETE_REPOSITORY)
    private readonly coached: ICoachedAthleteRepository,
  ) {}

  async execute(
    command: CreateCoachedAthleteCommand,
  ): Promise<CreatedCoachedAthlete> {
    const accountId = randomUUID();
    // Validated before any read, so bad input costs no query.
    const profile = Profile.create(
      {
        accountId,
        cedula: command.cedula,
        firstName: command.firstName,
        lastName: command.lastName,
        gender: command.gender,
        birthdate: command.birthdate,
        phone: command.phone,
      },
      new Date(),
    );
    const competitor = CompetitorProfile.create({
      accountId,
      heightCm: command.heightCm,
      weightKg: command.weightKg,
      coachAccountId: command.coachAccountId,
    });

    const coach = await this.directory.findCoach(command.coachAccountId);
    if (!coach?.isActive) throw new CoachNotAvailableException();
    if (await this.profiles.isCedulaTaken(profile.cedula)) {
      throw new CedulaAlreadyRegisteredException();
    }

    const provisioned = await this.directory.provisionAthlete(
      accountId,
      command.email,
    );

    try {
      await this.coached.create(profile, competitor, {
        actorAccountId: command.coachAccountId,
        targetAccountId: accountId,
        changedFields: [
          ...profile.changedFields(null),
          ...competitor.changedFields(null),
        ],
      });
    } catch (error) {
      await this.directory.discardProvisionedAccount(accountId);
      throw error;
    }

    return {
      accountId,
      email: provisioned.email,
      temporaryPassword: provisioned.temporaryPassword,
    };
  }
}
