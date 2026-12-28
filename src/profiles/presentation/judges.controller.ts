import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GetPublicJudgeUseCase } from '../application/use-cases/get-public-judge.use-case';
import { ListPublicJudgesUseCase } from '../application/use-cases/list-public-judges.use-case';
import { JudgesListRequestDto } from './dtos/judges-list-request.dto';
import {
  PublicJudgeResponseDto,
  PublicJudgesPageResponseDto,
} from './dtos/public-judge-response.dto';

/**
 * The public directory. No guard on purpose: the federation publishes it to
 * visitors without an account (decided 2026-12-27). It answers only what a
 * judge agreed to publish, and sits in its own class so no guarded route can
 * share it. The global rate limit applies.
 */
@ApiTags('judges')
@Controller('judges')
export class JudgesController {
  constructor(
    private readonly listUseCase: ListPublicJudgesUseCase,
    private readonly getUseCase: GetPublicJudgeUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Public judges directory, by last name.' })
  list(
    @Query() query: JudgesListRequestDto,
  ): Promise<PublicJudgesPageResponseDto> {
    return this.listUseCase.execute({ page: query.page, limit: query.limit });
  }

  @Get(':slug')
  @ApiOperation({ summary: 'One judge’s public information.' })
  @ApiNotFoundResponse({ description: 'JudgeNotFoundException.' })
  getOne(@Param('slug') slug: string): Promise<PublicJudgeResponseDto> {
    return this.getUseCase.execute({ slug });
  }
}
