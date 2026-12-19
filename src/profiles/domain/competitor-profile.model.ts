import { InvalidHeightException } from './exceptions/invalid-height.exception';
import { InvalidWeightException } from './exceptions/invalid-weight.exception';

export const HEIGHT_MIN_CM = 100;
export const HEIGHT_MAX_CM = 250;
export const WEIGHT_MIN_KG = 30;
export const WEIGHT_MAX_KG = 250;

/** The fields an audit entry may name. Values are never audited. */
export type CompetitorField = 'heightCm' | 'weightKg' | 'coachAccountId';

export interface CompetitorProfileInput {
  accountId: string;
  heightCm?: number | null;
  weightKg?: number | null;
  coachAccountId?: string | null;
}

/**
 * What an athlete adds to the account profile: height, current weight (it
 * pre-fills registrations) and one optional coach. All optional: the
 * registration slice rejects a registration missing what its category needs.
 */
export class CompetitorProfile {
  private constructor(
    public readonly accountId: string,
    public readonly heightCm: number | null,
    public readonly weightKg: number | null,
    public readonly coachAccountId: string | null,
  ) {}

  /** Height is whole centimetres; weight is rounded to one decimal. */
  static create(input: CompetitorProfileInput): CompetitorProfile {
    return new CompetitorProfile(
      input.accountId,
      CompetitorProfile.checkHeight(input.heightCm ?? null),
      CompetitorProfile.checkWeight(input.weightKg ?? null),
      input.coachAccountId ?? null,
    );
  }

  /** Rebuilds a stored profile, which was validated when it was saved. */
  static restore(input: CompetitorProfileInput): CompetitorProfile {
    return new CompetitorProfile(
      input.accountId,
      input.heightCm ?? null,
      input.weightKg ?? null,
      input.coachAccountId ?? null,
    );
  }

  /**
   * The fields that differ from `previous`. With no previous profile, every
   * field that has a value counts as changed.
   */
  changedFields(previous: CompetitorProfile | null): CompetitorField[] {
    const current = this.fieldValues();
    const before = previous?.fieldValues();
    return (Object.keys(current) as CompetitorField[]).filter((field) =>
      before ? before[field] !== current[field] : current[field] !== null,
    );
  }

  private fieldValues(): Record<CompetitorField, number | string | null> {
    return {
      heightCm: this.heightCm,
      weightKg: this.weightKg,
      coachAccountId: this.coachAccountId,
    };
  }

  private static checkHeight(raw: number | null): number | null {
    if (raw === null) return null;
    if (!Number.isInteger(raw) || raw < HEIGHT_MIN_CM || raw > HEIGHT_MAX_CM) {
      throw new InvalidHeightException();
    }
    return raw;
  }

  private static checkWeight(raw: number | null): number | null {
    if (raw === null) return null;
    if (!Number.isFinite(raw) || raw < WEIGHT_MIN_KG || raw > WEIGHT_MAX_KG) {
      throw new InvalidWeightException();
    }
    return Math.round(raw * 10) / 10;
  }
}
