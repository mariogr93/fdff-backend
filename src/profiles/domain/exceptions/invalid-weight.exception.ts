import { DomainException } from '../../../shared/domain/domain.exception';

export class InvalidWeightException extends DomainException {
  constructor() {
    super('Weight must be from 30 to 250 kilograms.', 400);
  }
}
