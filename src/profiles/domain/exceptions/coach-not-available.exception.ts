import { DomainException } from '../../../shared/domain/domain.exception';

export class CoachNotAvailableException extends DomainException {
  constructor() {
    super('The coach does not exist or is not active.', 400);
  }
}
