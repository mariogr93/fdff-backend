import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IamModule } from '../iam/iam.module';
import { I_ACCOUNT_DIRECTORY } from './application/ports/account-directory';
import { I_COMPETITOR_PROFILE_REPOSITORY } from './application/ports/competitor-profile.repository';
import { GetCompetitorProfileUseCase } from './application/use-cases/get-competitor-profile.use-case';
import { SaveCompetitorProfileUseCase } from './application/use-cases/save-competitor-profile.use-case';
import { CompetitorProfileOrmEntity } from './infrastructure/persistence/competitor-profile.orm-entity';
import { TypeOrmCompetitorProfileRepository } from './infrastructure/persistence/typeorm-competitor-profile.repository';
import { IamAccountDirectory } from './infrastructure/iam-account-directory.adapter';
import { CompetitorProfilesController } from './presentation/competitor-profiles.controller';
import { I_PROFILE_REPOSITORY } from './application/ports/profile.repository';
import { GetProfileUseCase } from './application/use-cases/get-profile.use-case';
import { SaveProfileUseCase } from './application/use-cases/save-profile.use-case';
import { AccountProfileOrmEntity } from './infrastructure/persistence/account-profile.orm-entity';
import { ProfileAuditOrmEntity } from './infrastructure/persistence/profile-audit.orm-entity';
import { TypeOrmProfileRepository } from './infrastructure/persistence/typeorm-profile.repository';
import { ProfilesController } from './presentation/profiles.controller';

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
    ]),
  ],
  controllers: [ProfilesController, CompetitorProfilesController],
  providers: [
    GetProfileUseCase,
    SaveProfileUseCase,
    GetCompetitorProfileUseCase,
    SaveCompetitorProfileUseCase,
    { provide: I_PROFILE_REPOSITORY, useClass: TypeOrmProfileRepository },
    {
      provide: I_COMPETITOR_PROFILE_REPOSITORY,
      useClass: TypeOrmCompetitorProfileRepository,
    },
    { provide: I_ACCOUNT_DIRECTORY, useClass: IamAccountDirectory },
  ],
})
export class ProfilesModule {}
