import { DomainException } from '../../../shared/domain/domain.exception';

export class JudgeNameTakenException extends DomainException {
  constructor() {
    super(
      'Another judge has this name. Add a second name or a second last name.',
      409,
    );
  }
}
