import { DomainException } from '../../../shared/domain/domain.exception';

export class InvalidJudgeNameException extends DomainException {
  constructor() {
    super('A judge needs a name with letters from A to Z or digits.', 400);
  }
}
