import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { BEARER_AUTH } from '../../shared/http/setup-openapi';
import { ListActiveCoachesUseCase } from '../application/use-cases/list-active-coaches.use-case';
import { UserRoles } from '../domain/enums/user-roles.enums';
import { CoachSummaryResponseDto } from './dtos/coach-summary-response.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { Roles, RolesGuard } from './guards/roles.guard';

/** The coach selector. Any signed-in account may read it: id and public name only. */
@ApiTags('coaches')
@ApiBearerAuth(BEARER_AUTH)
@ApiUnauthorizedResponse({
  description: 'Missing, expired or revoked access token.',
})
@ApiForbiddenResponse({
  description: 'The session must change its password first.',
})
@Controller('coaches')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...Object.values(UserRoles))
export class CoachesController {
  constructor(
    private readonly listActiveCoachesUseCase: ListActiveCoachesUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Active coaches by display name.' })
  async list(): Promise<CoachSummaryResponseDto[]> {
    const coaches = await this.listActiveCoachesUseCase.execute();
    return coaches.map(({ accountId, displayName }) => ({
      accountId,
      displayName,
    }));
  }
}
