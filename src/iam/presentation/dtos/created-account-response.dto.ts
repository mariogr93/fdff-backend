import { AccountResponseDto } from './account-response.dto';

/** `201` of `POST /accounts`: the only answer that carries the temporary password. */
export class CreatedAccountResponseDto extends AccountResponseDto {
  /** Works for one sign-in, which forces a password change. Never shown again. */
  temporaryPassword: string;
}
