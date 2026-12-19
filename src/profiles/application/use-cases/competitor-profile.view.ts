import { CompetitorProfile } from '../../domain/competitor-profile.model';
import type { CoachInfo } from '../ports/account-directory';

/** A competitor profile with its coach's public name resolved. */
export interface CompetitorProfileView {
  profile: CompetitorProfile;
  coach: CoachInfo | null;
}
