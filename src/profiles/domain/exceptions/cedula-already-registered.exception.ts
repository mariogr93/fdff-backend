import { DomainException } from '../../../shared/domain/domain.exception';

/** One person, one cédula: the unique constraint on account_profiles.cedula. */
export class CedulaAlreadyRegisteredException extends DomainException {
  constructor() {
    super('Another account already uses this cédula.', 400);
  }
}
