import { DomainException } from '../../../shared/domain/domain.exception';

export class CompetitorProfileNotFoundException extends DomainException {
  constructor() {
    super('This athlete has no competitor profile yet.', 404);
  }
}
