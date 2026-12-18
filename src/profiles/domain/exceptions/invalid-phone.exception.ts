import { DomainException } from '../../../shared/domain/domain.exception';

/** Rule in Profile; keep this message in step with it. */
export class InvalidPhoneException extends DomainException {
  constructor() {
    super(
      'The phone must have 7 to 20 characters: digits, spaces, "+", "-", "(" or ")".',
      400,
    );
  }
}
