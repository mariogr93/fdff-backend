import { DomainException } from '../../../shared/domain/domain.exception';

/** The athletes' coach selector must never show two identical names. */
export class CoachDisplayNameTakenException extends DomainException {
  constructor() {
    super('Another coach already uses this display name.', 400);
  }
}
