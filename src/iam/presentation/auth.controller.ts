import {
  Body,
  Controller,
  Inject,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  BEARER_AUTH,
  REFRESH_COOKIE_AUTH,
} from '../../shared/http/setup-openapi';
import type { AuthenticatedUser } from '../application/ports/authenticated-user';
import { ChangePasswordUseCase } from '../application/use-cases/change-password.use-case';
import { UserRoles } from '../domain/enums/user-roles.enums';
import { ChangePasswordDto } from './dtos/change-password.dto';
import { ForgotPasswordDto } from './dtos/forgot-password.dto';
import { RequestTemporaryPasswordUseCase } from '../application/use-cases/request-temporary-password.use-case';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  AllowWhilePasswordChangePending,
  Roles,
  RolesGuard,
} from './guards/roles.guard';
import {
  AccountResponseDto,
  CoachAccountResponseDto,
} from './dtos/account-response.dto';
import { AuthSessionResponseDto } from './dtos/auth-session-response.dto';
import {
  type AuthPolicy,
  I_AUTH_POLICY,
} from '../application/ports/auth-policy';
import type { Request, Response } from 'express';
import { LoginAccountUseCase } from '../application/use-cases/login-account.use-case';
import { RefreshAccountUseCase } from '../application/use-cases/refresh-account.use-case';
import { RegisterAccountUseCase } from '../application/use-cases/register-account.use-case';
import { RegisterCoachUseCase } from '../application/use-cases/register-coach.use-case';
import {
  buildRefreshTokenCookieOptions,
  buildClearRefreshTokenCookieOptions,
  REFRESH_TOKEN_COOKIE,
} from '../infrastructure/security/auth-cookie.util';
import { LoginDto } from './dtos/login.dto';
import { RegisterAccountDto } from './dtos/register-account.dto';
import { RegisterCoachDto } from './dtos/register-coach.dto';
import { LogoutAccountUseCase } from '../application/use-cases/logout-account.use-case';
import { SameOriginGuard } from './guards/same-origin.guard';

/** cookie-parser types req.cookies as `any`; narrow it in one place. */
const readRefreshCookie = (req: Request): string | undefined => {
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  return cookies?.[REFRESH_TOKEN_COOKIE];
};

@ApiTags('auth')
@ApiForbiddenResponse({
  description: 'The request came from an origin not in FRONTEND_URL.',
})
@ApiUnsupportedMediaTypeResponse({
  description: 'The body was not application/json.',
})
@ApiTooManyRequestsResponse({ description: 'Rate limit for this route hit.' })
@Controller('auth')
@UseGuards(SameOriginGuard)
export class AuthController {
  constructor(
    private readonly registerAccount: RegisterAccountUseCase,
    private readonly registerCoachUseCase: RegisterCoachUseCase,
    private readonly loginAccount: LoginAccountUseCase,
    private readonly logoutAccount: LogoutAccountUseCase,
    private readonly refreshAccount: RefreshAccountUseCase,
    private readonly changePasswordUseCase: ChangePasswordUseCase,
    private readonly requestTemporaryPassword: RequestTemporaryPasswordUseCase,
    @Inject(I_AUTH_POLICY)
    private readonly policy: AuthPolicy,
  ) {}

  // Public and unauthenticated. It needs no role guard because the use case
  // cannot create anything but a PENDING ATHLETE.
  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 3600000 } })
  @ApiOperation({
    summary:
      'Self-signup. Always creates a PENDING athlete an admin must activate.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid input, or the email is already registered.',
  })
  async register(@Body() dto: RegisterAccountDto): Promise<AccountResponseDto> {
    const account = await this.registerAccount.execute({
      email: dto.email,
      plainPassword: dto.password,
    });

    return {
      id: account.id,
      email: account.email,
      role: account.role,
      status: account.status,
    };
  }

  // Public and unauthenticated, like register: the use case cannot create
  // anything but a PENDING COACH.
  @Post('register-coach')
  @Throttle({ default: { limit: 10, ttl: 3600000 } })
  @ApiOperation({
    summary:
      'Coach self-signup. Creates a PENDING coach with its display name; an admin must activate it.',
  })
  @ApiBadRequestResponse({
    description:
      'Invalid input, the email is already registered, or another coach uses the display name.',
  })
  async registerCoach(
    @Body() dto: RegisterCoachDto,
  ): Promise<CoachAccountResponseDto> {
    const { account, profile } = await this.registerCoachUseCase.execute({
      email: dto.email,
      plainPassword: dto.password,
      displayName: dto.displayName,
    });

    return {
      id: account.id,
      email: account.email,
      role: account.role,
      status: account.status,
      displayName: profile.displayName,
    };
  }

  // Public. Always 202, whatever the address, so it cannot be used to learn
  // which emails have accounts.
  @Post('forgot-password')
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary:
      'Forgot password. Emails a one-time temporary password (valid 1 hour) to an active account. Always 202.',
  })
  @ApiAcceptedResponse({
    description:
      'Accepted. Sent only if the address belongs to an active account; the answer never says.',
  })
  @ApiBadRequestResponse({ description: 'The email is not valid.' })
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<void> {
    await this.requestTemporaryPassword.execute({ email: dto.email });
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Sign in. Sets the HttpOnly refresh_token cookie (Path=/api/auth).',
  })
  @ApiUnauthorizedResponse({
    description:
      'Wrong email or password (one generic answer for both), or the account is not active.',
  })
  @ApiResponse({
    status: 423,
    description:
      'Locked after too many failed attempts; told only to someone with the right password.',
  })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponseDto> {
    const result = await this.loginAccount.execute({
      email: dto.email,
      plainPassword: dto.password,
    });

    res.cookie(
      REFRESH_TOKEN_COOKIE,
      result.refreshToken,
      buildRefreshTokenCookieOptions(
        this.policy.refreshTokenTtlMs,
        this.policy.secureCookies,
      ),
    );

    return {
      accessToken: result.accessToken,
      accountId: result.accountId,
      role: result.role,
      mustChangePassword: result.mustChangePassword,
    };
  }

  @Post('logout')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_AUTH)
  @ApiOperation({
    summary:
      'Ends the session: clears the cookie and revokes the access tokens already issued. Always 200.',
  })
  @ApiOkResponse({
    description: 'Signed out (also when there was no session).',
  })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.logoutAccount.execute(readRefreshCookie(req));

    res.clearCookie(
      REFRESH_TOKEN_COOKIE,
      buildClearRefreshTokenCookieOptions(this.policy.secureCookies),
    );

    return;
  }

  @Post('refresh')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_AUTH)
  @ApiOperation({
    summary:
      'Exchanges the refresh_token cookie for a new access token and a rotated cookie.',
  })
  @ApiUnauthorizedResponse({
    description:
      'Missing, expired, unknown or already-used refresh token (one answer for all).',
  })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponseDto> {
    const plainRefreshToken = readRefreshCookie(req);
    if (!plainRefreshToken) {
      throw new UnauthorizedException('Refresh token cookie is missing.');
    }

    const result = await this.refreshAccount.execute(plainRefreshToken);
    res.cookie(
      REFRESH_TOKEN_COOKIE,
      result.refreshToken,
      buildRefreshTokenCookieOptions(
        this.policy.refreshTokenTtlMs,
        this.policy.secureCookies,
      ),
    );

    return {
      accessToken: result.accessToken,
      accountId: result.accountId,
      role: result.role,
      mustChangePassword: result.mustChangePassword,
    };
  }

  // The only route here that needs a bearer token, so its guards sit on the
  // method: the rest of this controller is public. SameOriginGuard still runs
  // first, from the class. Every role may use it, so a new role is not locked
  // out, and it is the one route a session restricted to changing the password
  // may call.
  @Post('change-password')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...Object.values(UserRoles))
  @AllowWhilePasswordChangePending()
  @Throttle({ default: { limit: 2, ttl: 600000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth(BEARER_AUTH)
  @ApiOperation({
    summary:
      'Change your password. Ends every session of the account, this one included, and clears the refresh cookie: sign in again with the new password.',
  })
  @ApiNoContentResponse({ description: 'Password changed; sessions ended.' })
  @ApiBadRequestResponse({
    description:
      'Invalid input, the current password is wrong, or the new one equals it.',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing, expired or revoked access token.',
  })
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @Req() req: Request & { user: AuthenticatedUser },
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.changePasswordUseCase.execute({
      accountId: req.user.id,
      currentPlainPassword: dto.currentPassword,
      newPlainPassword: dto.newPassword,
    });

    res.clearCookie(
      REFRESH_TOKEN_COOKIE,
      buildClearRefreshTokenCookieOptions(this.policy.secureCookies),
    );
  }
}
