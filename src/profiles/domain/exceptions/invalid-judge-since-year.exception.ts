import { DomainException } from '../../../shared/domain/domain.exception';

export class InvalidJudgeSinceYearException extends DomainException {
  constructor() {
    super('The year must be a whole year from 1950 to the current one.', 400);
  }
}
