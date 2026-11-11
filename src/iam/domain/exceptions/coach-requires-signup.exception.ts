import { DomainException } from '../../../shared/domain/domain.exception';

/** A COACH account needs a display name, which only coach signup collects. */
export class CoachRequiresSignupException extends DomainException {
  constructor() {
    super(
      'Coach accounts are created through coach signup, which collects the display name.',
      400,
    );
  }
}
