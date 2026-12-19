import { DomainException } from '../../../shared/domain/domain.exception';

export class NotAnAthleteException extends DomainException {
  constructor() {
    super('Only athletes have a competitor profile.', 400);
  }
}
