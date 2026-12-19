import { DomainException } from '../../../shared/domain/domain.exception';

export class ProfileRequiredException extends DomainException {
  constructor() {
    super('Complete the account profile before the competitor profile.', 409);
  }
}
