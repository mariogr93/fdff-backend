import { DomainException } from '../../../shared/domain/domain.exception';

/** Limits live in CoachProfile; keep this message in step with them. */
export class InvalidCoachDisplayNameException extends DomainException {
  constructor() {
    super('The coach display name must be 2 to 80 characters long.', 400);
  }
}
