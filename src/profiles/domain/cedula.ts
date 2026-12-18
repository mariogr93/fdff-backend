import { InvalidCedulaException } from './exceptions/invalid-cedula.exception';

/**
 * The Dominican national ID. Stored as exactly 11 digits; the frontend shows
 * it as 000-0000000-0. There is no check-digit validation (decided
 * 2026-12-16): only the format, and uniqueness, which the database enforces.
 *
 * Personal data: never log the value.
 */
export class Cedula {
  private constructor(public readonly value: string) {}

  /** Removes hyphens and spaces, then requires exactly 11 digits. */
  static parse(raw: string): Cedula {
    const digits = raw.replace(/[-\s]/g, '');
    if (!/^\d{11}$/.test(digits)) {
      throw new InvalidCedulaException();
    }
    return new Cedula(digits);
  }

  /** Rebuilds a stored value, which was validated when it was saved. */
  static restore(value: string): Cedula {
    return new Cedula(value);
  }

  equals(other: Cedula): boolean {
    return this.value === other.value;
  }
}
