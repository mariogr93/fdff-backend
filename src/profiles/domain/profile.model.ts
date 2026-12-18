import { Cedula } from './cedula';
import { Gender } from './enums/gender.enum';
import { InvalidBirthdateException } from './exceptions/invalid-birthdate.exception';
import { InvalidGenderException } from './exceptions/invalid-gender.exception';
import { InvalidPhoneException } from './exceptions/invalid-phone.exception';
import { InvalidProfileNameException } from './exceptions/invalid-profile-name.exception';

export const PROFILE_NAME_MAX = 100;
export const EARLIEST_BIRTHDATE = '1900-01-01';
const PHONE_PATTERN = /^[0-9+()\-\s]{7,20}$/;

/** The fields an audit entry may name. Values are never audited. */
export type ProfileField =
  | 'cedula'
  | 'firstName'
  | 'lastName'
  | 'gender'
  | 'birthdate'
  | 'phone';

export interface ProfileInput {
  accountId: string;
  cedula: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  /** Calendar date, YYYY-MM-DD. No time and no time zone. */
  birthdate: string;
  phone?: string | null;
}

/**
 * Personal data every account completes, whatever its role (decided
 * 2026-12-16). A profile exists only when it is complete: there is no partial
 * profile, so "no profile" means "incomplete".
 *
 * Personal data: never log cédula, birthdate or phone.
 */
export class Profile {
  private constructor(
    public readonly accountId: string,
    public readonly cedula: Cedula,
    public readonly firstName: string,
    public readonly lastName: string,
    public readonly gender: Gender,
    public readonly birthdate: string,
    public readonly phone: string | null,
  ) {}

  /**
   * Validates and normalizes the input. `today` is a parameter so the
   * birthdate rule is testable without faking time.
   */
  static create(input: ProfileInput, today: Date): Profile {
    const phone = input.phone?.trim() || null;
    if (phone !== null && !PHONE_PATTERN.test(phone)) {
      throw new InvalidPhoneException();
    }
    // The DTO checks it too; this covers callers that are not HTTP requests.
    if (!Object.values(Gender).includes(input.gender)) {
      throw new InvalidGenderException();
    }
    return new Profile(
      input.accountId,
      Cedula.parse(input.cedula),
      Profile.trimName(input.firstName),
      Profile.trimName(input.lastName),
      input.gender,
      Profile.checkBirthdate(input.birthdate, today),
      phone,
    );
  }

  /** Rebuilds a stored profile, which was validated when it was saved. */
  static restore(input: ProfileInput): Profile {
    return new Profile(
      input.accountId,
      Cedula.restore(input.cedula),
      input.firstName,
      input.lastName,
      input.gender,
      input.birthdate,
      input.phone ?? null,
    );
  }

  /**
   * Whole years on `today` (UTC date). Lets a judge see the age without the
   * birthdate. Someone born on 29 February turns a year older on 1 March in
   * non-leap years.
   */
  ageOn(today: Date): number {
    const [year, month, day] = this.birthdate.split('-').map(Number);
    const hadBirthday =
      today.getUTCMonth() + 1 > month ||
      (today.getUTCMonth() + 1 === month && today.getUTCDate() >= day);
    return today.getUTCFullYear() - year - (hadBirthday ? 0 : 1);
  }

  /**
   * The fields that differ from `previous`. With no previous profile, every
   * field that has a value counts as changed.
   */
  changedFields(previous: Profile | null): ProfileField[] {
    const current = this.fieldValues();
    const before = previous?.fieldValues();
    return (Object.keys(current) as ProfileField[]).filter((field) =>
      before ? before[field] !== current[field] : current[field] !== null,
    );
  }

  private fieldValues(): Record<ProfileField, string | null> {
    return {
      cedula: this.cedula.value,
      firstName: this.firstName,
      lastName: this.lastName,
      gender: this.gender,
      birthdate: this.birthdate,
      phone: this.phone,
    };
  }

  private static trimName(raw: string): string {
    const trimmed = raw.trim();
    if (trimmed.length < 1 || trimmed.length > PROFILE_NAME_MAX) {
      throw new InvalidProfileNameException();
    }
    return trimmed;
  }

  /** A real calendar date, from 1900-01-01 up to the day before `today` (UTC). */
  private static checkBirthdate(raw: string, today: Date): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!match) throw new InvalidBirthdateException();

    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    // Date.UTC rolls 2001-02-30 over to March; a real date survives the round trip.
    const isRealDate =
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day;
    const todayIso = today.toISOString().slice(0, 10);

    // ISO dates compare correctly as strings.
    if (!isRealDate || raw < EARLIEST_BIRTHDATE || raw >= todayIso) {
      throw new InvalidBirthdateException();
    }
    return raw;
  }
}
