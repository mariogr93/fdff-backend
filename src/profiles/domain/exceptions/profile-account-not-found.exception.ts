import { DomainException } from '../../../shared/domain/domain.exception';

/** An admin saved a profile for an account id that does not exist. */
export class ProfileAccountNotFoundException extends DomainException {
  constructor() {
    super('No account has this id.', 404);
  }
}
