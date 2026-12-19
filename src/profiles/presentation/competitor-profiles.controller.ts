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
  ApiConflictResponse,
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
import type { CompetitorProfileView } from '../application/use-cases/competitor-profile.view';
import { GetCompetitorProfileUseCase } from '../application/use-cases/get-competitor-profile.use-case';
import { SaveCompetitorProfileUseCase } from '../application/use-cases/save-competitor-profile.use-case';
import { CompetitorProfileResponseDto } from './dtos/competitor-profile-response.dto';
import { SaveCompetitorProfileDto } from './dtos/save-competitor-profile.dto';

type GuardedRequest = Request & { user: AuthenticatedUser };

const toResponse = ({
  profile,
  coach,
}: CompetitorProfileView): CompetitorProfileResponseDto => ({
  accountId: profile.accountId,
  heightCm: profile.heightCm,
  weightKg: profile.weightKg,
  coach: coach
    ? { accountId: coach.accountId, displayName: coach.displayName }
    : null,
});

/**
 * What an athlete adds to the account profile. The athlete reads and writes
 * their own; ADMIN reads and writes any athlete's. `me` is declared before
 * `:accountId` so it is matched first.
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
@Roles(UserRoles.ATHLETE)
export class CompetitorProfilesController {
  constructor(
    private readonly getUseCase: GetCompetitorProfileUseCase,
    private readonly saveUseCase: SaveCompetitorProfileUseCase,
  ) {}

  @Get('me/competitor')
  @ApiOperation({
    summary: 'Your competitor details. 404 means none saved yet.',
  })
  @ApiNotFoundResponse({
    description: 'CompetitorProfileNotFoundException: nothing saved yet.',
  })
  async getOwn(
    @Req() req: GuardedRequest,
  ): Promise<CompetitorProfileResponseDto> {
    return toResponse(
      await this.getUseCase.execute({ accountId: req.user.id }),
    );
  }

  @Put('me/competitor')
  @ApiOperation({ summary: 'Create or replace your competitor details.' })
  @ApiBadRequestResponse({
    description:
      'Validation, or InvalidHeight, InvalidWeight, CoachNotAvailable.',
  })
  @ApiConflictResponse({
    description:
      'ProfileRequiredException: complete the account profile first.',
  })
  async saveOwn(
    @Req() req: GuardedRequest,
    @Body() dto: SaveCompetitorProfileDto,
  ): Promise<CompetitorProfileResponseDto> {
    return toResponse(
      await this.saveUseCase.execute({
        ...dto,
        actorAccountId: req.user.id,
        accountId: req.user.id,
      }),
    );
  }

  // ParseUUIDPipe turns a malformed id into a 400 instead of a Postgres 500.
  @Get(':accountId/competitor')
  @Roles(UserRoles.ADMIN)
  @ApiOperation({ summary: 'Any athlete’s competitor details. ADMIN only.' })
  @ApiNotFoundResponse({
    description: 'CompetitorProfileNotFoundException: nothing saved yet.',
  })
  async getOne(
    @Param('accountId', ParseUUIDPipe) accountId: string,
  ): Promise<CompetitorProfileResponseDto> {
    return toResponse(await this.getUseCase.execute({ accountId }));
  }

  @Put(':accountId/competitor')
  @Roles(UserRoles.ADMIN)
  @ApiOperation({
    summary:
      'Create or replace any athlete’s competitor details. ADMIN only; audited.',
  })
  @ApiBadRequestResponse({
    description:
      'Validation, or InvalidHeight, InvalidWeight, CoachNotAvailable, NotAnAthlete.',
  })
  @ApiNotFoundResponse({
    description: 'ProfileAccountNotFoundException: no account has this id.',
  })
  @ApiConflictResponse({
    description: 'ProfileRequiredException: no account profile yet.',
  })
  async saveOne(
    @Req() req: GuardedRequest,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @Body() dto: SaveCompetitorProfileDto,
  ): Promise<CompetitorProfileResponseDto> {
    return toResponse(
      await this.saveUseCase.execute({
        ...dto,
        actorAccountId: req.user.id,
        accountId,
      }),
    );
  }
}
