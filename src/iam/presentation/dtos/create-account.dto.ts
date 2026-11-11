import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { IsPasswordStrong } from '../../../shared/validators/password-strength.validator';
import { UserRoles } from '../../domain/enums/user-roles.enums';

/** COACH is left out: coaches sign up through POST /auth/register-coach. */
const CREATABLE_ROLES = Object.values(UserRoles).filter(
  (role) => role !== UserRoles.COACH,
);

/** Admin-only account creation. The role is required and explicit. */
export class CreateAccountDto {
  @IsEmail()
  @MaxLength(100)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(20)
  @IsPasswordStrong()
  password: string;

  @IsIn(CREATABLE_ROLES)
  role: UserRoles;
}
