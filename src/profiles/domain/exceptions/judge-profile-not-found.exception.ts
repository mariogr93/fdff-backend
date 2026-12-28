import { DomainException } from '../../../shared/domain/domain.exception';

export class JudgeProfileNotFoundException extends DomainException {
  constructor() {
    super('This judge has no judge data yet.', 404);
  }
}
