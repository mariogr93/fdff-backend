import { DomainException } from '../../../shared/domain/domain.exception';

/** Limits live in Profile; keep this message in step with them. */
export class InvalidBirthdateException extends DomainException {
  constructor() {
    super(
      'The birthdate must be a real date (YYYY-MM-DD) between 1900-01-01 and yesterday.',
      400,
    );
  }
}
