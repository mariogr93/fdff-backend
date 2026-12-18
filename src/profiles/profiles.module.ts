import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IamModule } from '../iam/iam.module';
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
    TypeOrmModule.forFeature([AccountProfileOrmEntity, ProfileAuditOrmEntity]),
  ],
  controllers: [ProfilesController],
  providers: [
    GetProfileUseCase,
    SaveProfileUseCase,
    { provide: I_PROFILE_REPOSITORY, useClass: TypeOrmProfileRepository },
  ],
})
export class ProfilesModule {}
