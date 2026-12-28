import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { I_ACCOUNT_REPOSITORY } from './application/ports/account.repository.interface';
import {
  type AuthPolicy,
  I_AUTH_POLICY,
} from './application/ports/auth-policy';
import { DEFAULT_LOCKOUT_POLICY } from './domain/account.model';
import { I_PASSWORD_HASHER } from './application/ports/password-hasher.port';
import { I_REFRESH_TOKEN_SERVICE } from './application/ports/refresh-token.port';
import { I_TOKEN_SERVICE } from './application/ports/token.service.port';
import { ChangePasswordUseCase } from './application/use-cases/change-password.use-case';
import { RequestTemporaryPasswordUseCase } from './application/use-cases/request-temporary-password.use-case';
import { I_MAILER } from './application/ports/mailer.port';
import { I_TEMPORARY_PASSWORD_GENERATOR } from './application/ports/temporary-password-generator.port';
import { OutboxMailer } from './infrastructure/mail/outbox-mailer';
import { CryptoTemporaryPasswordGenerator } from './infrastructure/security/crypto-temporary-password-generator';
import { GetAccountsUseCase } from './application/use-cases/get-accounts.use-case';
import { LoginAccountUseCase } from './application/use-cases/login-account.use-case';
import { RefreshAccountUseCase } from './application/use-cases/refresh-account.use-case';
import { RegisterAccountUseCase } from './application/use-cases/register-account.use-case';
import { RegisterCoachUseCase } from './application/use-cases/register-coach.use-case';
import { I_COACH_REGISTRATION_REPOSITORY } from './application/ports/coach-registration.repository';
import { I_COACH_DIRECTORY_REPOSITORY } from './application/ports/coach-directory.repository';
import { FindAccountRoleUseCase } from './application/use-cases/find-account-role.use-case';
import { DiscardProvisionedAccountUseCase } from './application/use-cases/discard-provisioned-account.use-case';
import { FindAccountsUseCase } from './application/use-cases/find-accounts.use-case';
import { ProvisionAthleteUseCase } from './application/use-cases/provision-athlete.use-case';
import { FindCoachUseCase } from './application/use-cases/find-coach.use-case';
import { ListActiveCoachesUseCase } from './application/use-cases/list-active-coaches.use-case';
import { TypeOrmCoachDirectoryRepository } from './infrastructure/persistence/typeorm-coach-directory.repository';
import { CoachesController } from './presentation/coaches.controller';
import { AccountOrmEntity } from './infrastructure/persistence/account.orm-entity';
import { CoachProfileOrmEntity } from './infrastructure/persistence/coach-profile.orm-entity';
import { TypeOrmAccountRepository } from './infrastructure/persistence/typeorm-account.repository';
import { TypeOrmCoachRegistrationRepository } from './infrastructure/persistence/typeorm-coach-registration.repository';
import { BcryptPasswordHasher } from './infrastructure/security/bcrypt-password-hasher';
import { loadJwtKeyPair } from './infrastructure/security/jwt-key.util';
import { JwtTokenService } from './infrastructure/security/jwt-token.service';
import { RefreshTokenService } from './infrastructure/security/refresh-token.service';
import { JwtStrategy } from './infrastructure/security/jwt.strategy';
import { AuthController } from './presentation/auth.controller';
import { AccountController } from './presentation/account.controller';
import { ActivateAccountUseCase } from './application/use-cases/activate-account.use-case';
import { CreateAccountUseCase } from './application/use-cases/create-account.use-case';
import { ListAccountsByRoleUseCase } from './application/use-cases/list-accounts-by-role.use-case';
import { ListActiveAccountIdsUseCase } from './application/use-cases/list-active-account-ids.use-case';
import { DeactivateAccountUseCase } from './application/use-cases/deactivate-account.use-case';
import { RolesGuard } from './presentation/guards/roles.guard';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard';
import { SameOriginGuard } from './presentation/guards/same-origin.guard';
import { LogoutAccountUseCase } from './application/use-cases/logout-account.use-case';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    TypeOrmModule.forFeature([AccountOrmEntity, CoachProfileOrmEntity]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const { privateKey, publicKey } = loadJwtKeyPair(config);

        return {
          privateKey,
          publicKey,
          signOptions: {
            algorithm: 'RS256',
            expiresIn: config.get<string>(
              'JWT_EXPIRES_IN',
              '15m',
            ) as JwtSignOptions['expiresIn'],
          },
        };
      },
    }),
  ],
  controllers: [AuthController, AccountController, CoachesController],
  providers: [
    JwtStrategy,
    ChangePasswordUseCase,
    RequestTemporaryPasswordUseCase,
    {
      // One driver today; validateEnv refuses it in production until a real
      // provider exists.
      provide: I_MAILER,
      useClass: OutboxMailer,
    },
    {
      provide: I_TEMPORARY_PASSWORD_GENERATOR,
      useClass: CryptoTemporaryPasswordGenerator,
    },
    RolesGuard,
    JwtAuthGuard,
    SameOriginGuard,
    RegisterAccountUseCase,
    RegisterCoachUseCase,
    ListActiveCoachesUseCase,
    FindCoachUseCase,
    FindAccountRoleUseCase,
    FindAccountsUseCase,
    ListAccountsByRoleUseCase,
    ListActiveAccountIdsUseCase,
    ProvisionAthleteUseCase,
    DiscardProvisionedAccountUseCase,
    LoginAccountUseCase,
    LogoutAccountUseCase,
    RefreshAccountUseCase,
    GetAccountsUseCase,
    ActivateAccountUseCase,
    CreateAccountUseCase,
    DeactivateAccountUseCase,
    {
      // Every tunable auth value is resolved here, once. Previously
      // REFRESH_TOKEN_EXPIRES_DAYS was parsed separately in two use cases.
      provide: I_AUTH_POLICY,
      inject: [ConfigService],
      useFactory: (config: ConfigService): AuthPolicy => {
        const refreshDays = parseInt(
          config.get<string>('REFRESH_TOKEN_EXPIRES_DAYS', '1'),
          10,
        );

        return {
          refreshTokenTtlMs: refreshDays * 24 * 60 * 60 * 1000,
          lockout: DEFAULT_LOCKOUT_POLICY,
          secureCookies:
            config.getOrThrow<string>('NODE_ENV') !== 'development',
        };
      },
    },
    {
      provide: I_ACCOUNT_REPOSITORY,
      useClass: TypeOrmAccountRepository,
    },
    {
      provide: I_COACH_REGISTRATION_REPOSITORY,
      useClass: TypeOrmCoachRegistrationRepository,
    },
    {
      provide: I_COACH_DIRECTORY_REPOSITORY,
      useClass: TypeOrmCoachDirectoryRepository,
    },
    {
      provide: I_PASSWORD_HASHER,
      useClass: BcryptPasswordHasher,
    },
    {
      provide: I_TOKEN_SERVICE,
      useClass: JwtTokenService,
    },
    {
      provide: I_REFRESH_TOKEN_SERVICE,
      useClass: RefreshTokenService,
    },
  ],
  // Authorization belongs to IAM, so the guards are published here. Any future
  // slice that guards a route must import IamModule: JwtAuthGuard resolves the
  // 'jwt' strategy registered by this module's PassportModule.
  exports: [
    RegisterAccountUseCase,
    LoginAccountUseCase,
    FindCoachUseCase,
    FindAccountRoleUseCase,
    FindAccountsUseCase,
    ProvisionAthleteUseCase,
    DiscardProvisionedAccountUseCase,
    ListAccountsByRoleUseCase,
    ListActiveAccountIdsUseCase,
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class IamModule {}
