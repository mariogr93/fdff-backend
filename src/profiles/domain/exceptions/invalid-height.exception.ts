import { DomainException } from '../../../shared/domain/domain.exception';

export class InvalidHeightException extends DomainException {
  constructor() {
    super('Height must be a whole number of centimetres from 100 to 250.', 400);
  }
}
