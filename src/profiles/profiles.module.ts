import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IamModule } from '../iam/iam.module';
import { I_ACCOUNT_DIRECTORY } from './application/ports/account-directory';
import { I_COACHED_ATHLETE_REPOSITORY } from './application/ports/coached-athlete.repository';
import { I_COMPETITOR_PROFILE_REPOSITORY } from './application/ports/competitor-profile.repository';
import { CreateCoachedAthleteUseCase } from './application/use-cases/create-coached-athlete.use-case';
import { ListCoachedAthletesUseCase } from './application/use-cases/list-coached-athletes.use-case';
import { GetCompetitorProfileUseCase } from './application/use-cases/get-competitor-profile.use-case';
import { SaveCompetitorProfileUseCase } from './application/use-cases/save-competitor-profile.use-case';
import { CompetitorProfileOrmEntity } from './infrastructure/persistence/competitor-profile.orm-entity';
import { TypeOrmCoachedAthleteRepository } from './infrastructure/persistence/typeorm-coached-athlete.repository';
import { TypeOrmCompetitorProfileRepository } from './infrastructure/persistence/typeorm-competitor-profile.repository';
import { IamAccountDirectory } from './infrastructure/iam-account-directory.adapter';
import { CoachedAthletesController } from './presentation/coached-athletes.controller';
import { CompetitorProfilesController } from './presentation/competitor-profiles.controller';
import { I_PROFILE_REPOSITORY } from './application/ports/profile.repository';
import { GetProfileUseCase } from './application/use-cases/get-profile.use-case';
import { SaveProfileUseCase } from './application/use-cases/save-profile.use-case';
import { AccountProfileOrmEntity } from './infrastructure/persistence/account-profile.orm-entity';
import { ProfileAuditOrmEntity } from './infrastructure/persistence/profile-audit.orm-entity';
import { TypeOrmProfileRepository } from './infrastructure/persistence/typeorm-profile.repository';
import { ProfilesController } from './presentation/profiles.controller';
import { I_JUDGE_PROFILE_REPOSITORY } from './application/ports/judge-profile.repository';
import { GetJudgeProfileUseCase } from './application/use-cases/get-judge-profile.use-case';
import { GetPublicJudgeUseCase } from './application/use-cases/get-public-judge.use-case';
import { ListJudgeAccountsUseCase } from './application/use-cases/list-judge-accounts.use-case';
import { ListPublicJudgesUseCase } from './application/use-cases/list-public-judges.use-case';
import { SaveJudgeProfileUseCase } from './application/use-cases/save-judge-profile.use-case';
import { SetJudgeVisibilityUseCase } from './application/use-cases/set-judge-visibility.use-case';
import { JudgeProfileOrmEntity } from './infrastructure/persistence/judge-profile.orm-entity';
import { TypeOrmJudgeProfileRepository } from './infrastructure/persistence/typeorm-judge-profile.repository';
import { JudgeProfilesController } from './presentation/judge-profiles.controller';
import { JudgesController } from './presentation/judges.controller';

/**
 * Personal data of every account, kept out of the auth code. IamModule is
 * imported for JwtAuthGuard and RolesGuard (ARCHITECTURE.md).
 */
@Module({
  imports: [
    IamModule,
    TypeOrmModule.forFeature([
      AccountProfileOrmEntity,
      CompetitorProfileOrmEntity,
      ProfileAuditOrmEntity,
      JudgeProfileOrmEntity,
    ]),
  ],
  controllers: [
    // First, so `GET profiles/judges` is not matched as `profiles/:accountId`.
    JudgeProfilesController,
    JudgesController,
    ProfilesController,
    CompetitorProfilesController,
    CoachedAthletesController,
  ],
  providers: [
    GetProfileUseCase,
    SaveProfileUseCase,
    GetCompetitorProfileUseCase,
    SaveCompetitorProfileUseCase,
    CreateCoachedAthleteUseCase,
    ListCoachedAthletesUseCase,
    GetJudgeProfileUseCase,
    SaveJudgeProfileUseCase,
    SetJudgeVisibilityUseCase,
    ListPublicJudgesUseCase,
    GetPublicJudgeUseCase,
    ListJudgeAccountsUseCase,
    {
      provide: I_JUDGE_PROFILE_REPOSITORY,
      useClass: TypeOrmJudgeProfileRepository,
    },
    { provide: I_PROFILE_REPOSITORY, useClass: TypeOrmProfileRepository },
    {
      provide: I_COMPETITOR_PROFILE_REPOSITORY,
      useClass: TypeOrmCompetitorProfileRepository,
    },
    {
      provide: I_COACHED_ATHLETE_REPOSITORY,
      useClass: TypeOrmCoachedAthleteRepository,
    },
    { provide: I_ACCOUNT_DIRECTORY, useClass: IamAccountDirectory },
  ],
})
export class ProfilesModule {}
