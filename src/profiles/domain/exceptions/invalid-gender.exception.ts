import { DomainException } from '../../../shared/domain/domain.exception';

/** Rule in Profile: one of the Gender values. */
export class InvalidGenderException extends DomainException {
  constructor() {
    super('The gender must be MALE or FEMALE.', 400);
  }
}
