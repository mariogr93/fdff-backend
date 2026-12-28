import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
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
import type { JudgeProfileRecord } from '../application/ports/judge-profile.repository';
import { GetJudgeProfileUseCase } from '../application/use-cases/get-judge-profile.use-case';
import { ListJudgeAccountsUseCase } from '../application/use-cases/list-judge-accounts.use-case';
import { SaveJudgeProfileUseCase } from '../application/use-cases/save-judge-profile.use-case';
import { SetJudgeVisibilityUseCase } from '../application/use-cases/set-judge-visibility.use-case';
import { JudgeAccountsPageResponseDto } from './dtos/judge-account-response.dto';
import { JudgeProfileResponseDto } from './dtos/judge-profile-response.dto';
import { JudgesListRequestDto } from './dtos/judges-list-request.dto';
import { SaveJudgeProfileDto } from './dtos/save-judge-profile.dto';
import { SetJudgeVisibilityDto } from './dtos/set-judge-visibility.dto';

type GuardedRequest = Request & { user: AuthenticatedUser };

const toResponse = ({
  judge,
  slug,
  hiddenByAdmin,
}: JudgeProfileRecord): JudgeProfileResponseDto => ({
  slug,
  judgeSinceYear: judge.judgeSinceYear,
  bio: judge.bio,
  showInPublicDirectory: judge.showInPublicDirectory,
  hiddenByAdmin,
});

/**
 * A judge writes their own judge data; an admin lists judge accounts and hides
 * a judge. Registered before ProfilesController, so `judges` is not read as an
 * `:accountId`.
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
@Roles(UserRoles.JUDGE)
export class JudgeProfilesController {
  constructor(
    private readonly getUseCase: GetJudgeProfileUseCase,
    private readonly saveUseCase: SaveJudgeProfileUseCase,
    private readonly listUseCase: ListJudgeAccountsUseCase,
    private readonly visibilityUseCase: SetJudgeVisibilityUseCase,
  ) {}

  @Get('me/judge')
  @ApiOperation({ summary: 'Your judge data. 404 means none saved yet.' })
  @ApiNotFoundResponse({
    description: 'JudgeProfileNotFoundException: nothing saved yet.',
  })
  async getOwn(@Req() req: GuardedRequest): Promise<JudgeProfileResponseDto> {
    return toResponse(
      await this.getUseCase.execute({ accountId: req.user.id }),
    );
  }

  @Put('me/judge')
  @ApiOperation({ summary: 'Create or replace your judge data.' })
  @ApiBadRequestResponse({
    description:
      'Validation, or InvalidJudgeSinceYear, InvalidJudgeBio, InvalidJudgeName.',
  })
  @ApiConflictResponse({
    description:
      'ProfileRequiredException: complete the account profile first. JudgeNameTakenException: add a second name or second last name.',
  })
  async saveOwn(
    @Req() req: GuardedRequest,
    @Body() dto: SaveJudgeProfileDto,
  ): Promise<JudgeProfileResponseDto> {
    return toResponse(
      await this.saveUseCase.execute({ ...dto, accountId: req.user.id }),
    );
  }

  @Get('judges')
  @Roles(UserRoles.ADMIN)
  @ApiOperation({ summary: 'Every judge account, newest first. ADMIN only.' })
  list(
    @Query() query: JudgesListRequestDto,
  ): Promise<JudgeAccountsPageResponseDto> {
    return this.listUseCase.execute({ page: query.page, limit: query.limit });
  }

  @Put(':accountId/judge/visibility')
  @Roles(UserRoles.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Hide a judge from the public directory, or lift that block. ADMIN only; audited.',
  })
  @ApiNoContentResponse({ description: 'Stored.' })
  @ApiNotFoundResponse({
    description: 'JudgeProfileNotFoundException: no judge data for this id.',
  })
  async setVisibility(
    @Req() req: GuardedRequest,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @Body() dto: SetJudgeVisibilityDto,
  ): Promise<void> {
    await this.visibilityUseCase.execute({
      actorAccountId: req.user.id,
      accountId,
      hidden: dto.hidden,
    });
  }
}
