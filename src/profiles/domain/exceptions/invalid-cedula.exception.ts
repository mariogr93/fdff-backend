import { DomainException } from '../../../shared/domain/domain.exception';

/** Rule in Cedula: 11 digits once hyphens and spaces are removed. */
export class InvalidCedulaException extends DomainException {
  constructor() {
    super('The cédula must have exactly 11 digits.', 400);
  }
}
