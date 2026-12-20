import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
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
import { CreateCoachedAthleteUseCase } from '../application/use-cases/create-coached-athlete.use-case';
import { ListCoachedAthletesUseCase } from '../application/use-cases/list-coached-athletes.use-case';
import { CoachedAthleteResponseDto } from './dtos/coached-athlete-response.dto';
import { CreateCoachedAthleteDto } from './dtos/create-coached-athlete.dto';
import { CreatedAthleteResponseDto } from './dtos/created-athlete-response.dto';

type GuardedRequest = Request & { user: AuthenticatedUser };

/**
 * A coach's own athletes. The coach is always the signed-in account: there is
 * no coach id in the path or the body, so a coach cannot act for another.
 */
@ApiTags('coaches')
@ApiBearerAuth(BEARER_AUTH)
@ApiUnauthorizedResponse({
  description: 'Missing, expired or revoked access token.',
})
@ApiForbiddenResponse({
  description:
    'The role may not use this route, or the session must change its password first.',
})
@Controller('coaches/me/athletes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRoles.COACH)
export class CoachedAthletesController {
  constructor(
    private readonly createUseCase: CreateCoachedAthleteUseCase,
    private readonly listUseCase: ListCoachedAthletesUseCase,
  ) {}

  @Post()
  @ApiOperation({
    summary:
      'Create an athlete linked to you, with a one-time temporary password.',
  })
  @ApiBadRequestResponse({
    description:
      'Validation, InvalidCedula, InvalidBirthdate, InvalidHeight, InvalidWeight, CoachNotAvailable, CedulaAlreadyRegistered or AccountAlreadyExists (email taken).',
  })
  async create(
    @Req() req: GuardedRequest,
    @Body() dto: CreateCoachedAthleteDto,
  ): Promise<CreatedAthleteResponseDto> {
    return this.createUseCase.execute({
      ...dto,
      coachAccountId: req.user.id,
    });
  }

  @Get()
  @ApiOperation({ summary: 'The athletes whose coach is you.' })
  async list(@Req() req: GuardedRequest): Promise<CoachedAthleteResponseDto[]> {
    return this.listUseCase.execute(req.user.id);
  }
}
