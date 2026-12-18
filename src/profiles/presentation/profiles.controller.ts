import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../iam/application/ports/authenticated-user';
import { UserRoles } from '../../iam/domain/enums/user-roles.enums';
import { JwtAuthGuard } from '../../iam/presentation/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../../iam/presentation/guards/roles.guard';
import { BEARER_AUTH } from '../../shared/http/setup-openapi';
import { GetProfileUseCase } from '../application/use-cases/get-profile.use-case';
import { SaveProfileUseCase } from '../application/use-cases/save-profile.use-case';
import { Profile } from '../domain/profile.model';
import { ProfileResponseDto } from './dtos/profile-response.dto';
import { ProfileSummaryResponseDto } from './dtos/profile-summary-response.dto';
import { SaveProfileDto } from './dtos/save-profile.dto';

type GuardedRequest = Request & { user: AuthenticatedUser };

const toResponse = (profile: Profile): ProfileResponseDto => ({
  accountId: profile.accountId,
  cedula: profile.cedula.value,
  firstName: profile.firstName,
  lastName: profile.lastName,
  gender: profile.gender,
  birthdate: profile.birthdate,
  phone: profile.phone,
});

/**
 * Every role completes its own profile. ADMIN reads and edits anyone's; JUDGE
 * reads anyone's summary (no cédula, no birthdate). Linked coaches come with
 * athlete profiles (step 4).
 */
@ApiTags('profiles')
@ApiBearerAuth(BEARER_AUTH)
@ApiUnauthorizedResponse({
  description: 'Missing, expired or revoked access token.',
})
@ApiForbiddenResponse({
  description:
    'The role may not use this route, or the session must change its password first.',
})
@Controller('profiles')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...Object.values(UserRoles))
export class ProfilesController {
  constructor(
    private readonly getProfileUseCase: GetProfileUseCase,
    private readonly saveProfileUseCase: SaveProfileUseCase,
  ) {}

  @Get('me')
  @ApiOperation({
    summary: 'Your own profile. 404 means it is not complete yet.',
  })
  @ApiNotFoundResponse({
    description: 'ProfileNotFoundException: no profile yet.',
  })
  async getOwn(@Req() req: GuardedRequest): Promise<ProfileResponseDto> {
    return toResponse(
      await this.getProfileUseCase.execute({ accountId: req.user.id }),
    );
  }

  @Put('me')
  @ApiOperation({ summary: 'Create or replace your own complete profile.' })
  @ApiBadRequestResponse({
    description:
      'Validation, or InvalidCedula, CedulaAlreadyRegistered, InvalidProfileName, InvalidBirthdate, InvalidPhone.',
  })
  async saveOwn(
    @Req() req: GuardedRequest,
    @Body() dto: SaveProfileDto,
  ): Promise<ProfileResponseDto> {
    return toResponse(
      await this.saveProfileUseCase.execute({
        ...dto,
        actorAccountId: req.user.id,
        accountId: req.user.id,
      }),
    );
  }

  // ParseUUIDPipe turns a malformed id into a 400 instead of a Postgres 500.
  @Get(':accountId')
  @Roles(UserRoles.ADMIN)
  @ApiOperation({ summary: 'Any account’s full profile. ADMIN only.' })
  @ApiNotFoundResponse({
    description: 'ProfileNotFoundException: no account, or no profile yet.',
  })
  async getOne(
    @Param('accountId', ParseUUIDPipe) accountId: string,
  ): Promise<ProfileResponseDto> {
    return toResponse(await this.getProfileUseCase.execute({ accountId }));
  }

  /** Cédula and birthdate stay private: a judge sees the age instead. */
  @Get(':accountId/summary')
  @Roles(UserRoles.ADMIN, UserRoles.JUDGE)
  @ApiOperation({
    summary:
      'Any account’s profile without cédula or birthdate (age instead). ADMIN and JUDGE.',
  })
  @ApiNotFoundResponse({
    description: 'ProfileNotFoundException: no account, or no profile yet.',
  })
  async getSummary(
    @Param('accountId', ParseUUIDPipe) accountId: string,
  ): Promise<ProfileSummaryResponseDto> {
    const profile = await this.getProfileUseCase.execute({ accountId });
    return {
      accountId: profile.accountId,
      firstName: profile.firstName,
      lastName: profile.lastName,
      gender: profile.gender,
      age: profile.ageOn(new Date()),
      phone: profile.phone,
    };
  }

  @Put(':accountId')
  @Roles(UserRoles.ADMIN)
  @ApiOperation({
    summary:
      'Create or replace any account’s profile. ADMIN only; audited when it is not your own.',
  })
  @ApiBadRequestResponse({
    description:
      'Validation, or InvalidCedula, CedulaAlreadyRegistered, InvalidProfileName, InvalidBirthdate, InvalidPhone.',
  })
  @ApiNotFoundResponse({
    description: 'ProfileAccountNotFoundException: no account has this id.',
  })
  async saveOne(
    @Req() req: GuardedRequest,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @Body() dto: SaveProfileDto,
  ): Promise<ProfileResponseDto> {
    return toResponse(
      await this.saveProfileUseCase.execute({
        ...dto,
        actorAccountId: req.user.id,
        accountId,
      }),
    );
  }
}
