import { DomainException } from '../../../shared/domain/domain.exception';

export class JudgeNotFoundException extends DomainException {
  constructor() {
    super('No judge with that address is in the public directory.', 404);
  }
}
