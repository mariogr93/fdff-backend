import { IsEmail, IsIn, MaxLength } from 'class-validator';
import { UserRoles } from '../../domain/enums/user-roles.enums';

/** COACH is left out: coaches sign up through POST /auth/register-coach. */
const CREATABLE_ROLES = Object.values(UserRoles).filter(
  (role) => role !== UserRoles.COACH,
);

/**
 * Admin-only account creation. The role is required and explicit. There is no
 * password field: the server generates a one-use one.
 */
export class CreateAccountDto {
  @IsEmail()
  @MaxLength(100)
  email: string;

  @IsIn(CREATABLE_ROLES)
  role: UserRoles;
}
