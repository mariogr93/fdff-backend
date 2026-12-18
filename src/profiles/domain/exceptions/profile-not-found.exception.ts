import { DomainException } from '../../../shared/domain/domain.exception';

/**
 * A profile is stored only once it is complete, so for the owner this means
 * "profile incomplete": the frontend sends them to the profile page.
 */
export class ProfileNotFoundException extends DomainException {
  constructor() {
    super('This account has no profile yet.', 404);
  }
}
