import { DomainException } from '../../../shared/domain/domain.exception';

export class InvalidJudgeBioException extends DomainException {
  constructor() {
    super('The bio can be at most 1000 characters long.', 400);
  }
}
