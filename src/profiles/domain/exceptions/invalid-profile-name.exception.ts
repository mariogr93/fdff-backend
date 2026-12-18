import { DomainException } from '../../../shared/domain/domain.exception';

/** Limits live in Profile; keep this message in step with them. */
export class InvalidProfileNameException extends DomainException {
  constructor() {
    super('First and last name must be 1 to 100 characters long.', 400);
  }
}
