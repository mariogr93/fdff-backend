import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../configure-app';
import type { AuthenticatedUser } from '../../iam/application/ports/authenticated-user';
import { UserRoles } from '../../iam/domain/enums/user-roles.enums';
import { JwtAuthGuard } from '../../iam/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../iam/presentation/guards/roles.guard';
import { I_ACCOUNT_DIRECTORY } from '../application/ports/account-directory';
import { I_COACHED_ATHLETE_REPOSITORY } from '../application/ports/coached-athlete.repository';
import { I_PROFILE_REPOSITORY } from '../application/ports/profile.repository';
import { CreateCoachedAthleteUseCase } from '../application/use-cases/create-coached-athlete.use-case';
import { ListCoachedAthletesUseCase } from '../application/use-cases/list-coached-athletes.use-case';
import { FakeAccountDirectory } from '../testing/fake-account-directory';
import { FakeCoachedAthleteRepository } from '../testing/fake-coached-athlete.repository';
import { FakeCompetitorProfileRepository } from '../testing/fake-competitor-profile.repository';
import { FakeProfileRepository } from '../testing/fake-profile.repository';
import { CoachedAthletesController } from './coached-athletes.controller';

const IDS: Record<UserRoles, string> = {
  [UserRoles.ADMIN]: '11111111-1111-4111-8111-111111111111',
  [UserRoles.JUDGE]: '22222222-2222-4222-8222-222222222222',
  [UserRoles.COACH]: '33333333-3333-4333-8333-333333333333',
  [UserRoles.ATHLETE]: '44444444-4444-4444-8444-444444444444',
};

interface ErrorResponse {
  statusCode: number;
  error: string;
}
interface CreatedBody {
  accountId: string;
  email: string;
  temporaryPassword: string;
}

const BODY = {
  email: 'ana@fdff.test',
  cedula: '001-1234567-8',
  firstName: 'Ana',
  lastName: 'Pérez',
  gender: 'FEMALE',
  birthdate: '1995-04-30',
  heightCm: 170,
  weightKg: 62.5,
};

/** Real HTTP pipeline and RolesGuard; JwtAuthGuard signs in as the `x-test-role` header. */
describe('CoachedAthletesController', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const profiles = new FakeProfileRepository();
    const competitors = new FakeCompetitorProfileRepository();
    const directory = new FakeAccountDirectory(undefined, [
      {
        accountId: IDS[UserRoles.COACH],
        displayName: 'Gym Uno',
        isActive: true,
      },
    ]);
    const moduleRef = await Test.createTestingModule({
      controllers: [CoachedAthletesController],
      providers: [
        CreateCoachedAthleteUseCase,
        ListCoachedAthletesUseCase,
        RolesGuard,
        { provide: I_PROFILE_REPOSITORY, useValue: profiles },
        { provide: I_ACCOUNT_DIRECTORY, useValue: directory },
        {
          provide: I_COACHED_ATHLETE_REPOSITORY,
          useValue: new FakeCoachedAthleteRepository(profiles, competitors),
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: AuthenticatedUser;
          }>();
          const role = req.headers['x-test-role'] as UserRoles;
          req.user = {
            id: IDS[role],
            email: `${role.toLowerCase()}@fdff.test`,
            role,
            mustChangePassword: false,
          };
          return true;
        },
      })
      .compile();

    app = configureApp(
      moduleRef.createNestApplication(),
    ) as INestApplication<App>;
    await app.init();
  });

  afterEach(() => app.close());

  const as = (role: UserRoles) => ({
    get: (path: string) =>
      request(app.getHttpServer()).get(path).set('x-test-role', role),
    post: (path: string) =>
      request(app.getHttpServer()).post(path).set('x-test-role', role),
  });

  it('a coach creates an athlete and then sees them in the list', async () => {
    const created = await as(UserRoles.COACH)
      .post('/api/coaches/me/athletes')
      .send(BODY);
    expect(created.status).toBe(201);
    const body = created.body as CreatedBody;
    expect(body.email).toBe('ana@fdff.test');
    expect(body.temporaryPassword).toBe('Fdff$Tigre4827');

    const list = await as(UserRoles.COACH).get('/api/coaches/me/athletes');
    expect(list.status).toBe(200);
    expect(list.body).toEqual([
      {
        accountId: body.accountId,
        email: 'ana@fdff.test',
        firstName: 'Ana',
        lastName: 'Pérez',
        status: 'ACTIVE',
      },
    ]);
  });

  it('answers 400 for a cédula already registered', async () => {
    await as(UserRoles.COACH).post('/api/coaches/me/athletes').send(BODY);

    const again = await as(UserRoles.COACH)
      .post('/api/coaches/me/athletes')
      .send({ ...BODY, email: 'otra@fdff.test' });

    expect(again.status).toBe(400);
    expect((again.body as ErrorResponse).error).toBe(
      'CedulaAlreadyRegisteredException',
    );
  });

  it('rejects an invalid email and ignores a role or coach field', async () => {
    const bad = await as(UserRoles.COACH)
      .post('/api/coaches/me/athletes')
      .send({ ...BODY, email: 'not-an-email' });
    expect(bad.status).toBe(400);

    const extra = await as(UserRoles.COACH)
      .post('/api/coaches/me/athletes')
      .send({ ...BODY, role: 'ADMIN', coachAccountId: 'x' });
    expect(extra.status).toBe(400);
  });

  it.each([UserRoles.ADMIN, UserRoles.JUDGE, UserRoles.ATHLETE])(
    'refuses %s with 403',
    async (role) => {
      expect(
        (await as(role).post('/api/coaches/me/athletes').send(BODY)).status,
      ).toBe(403);
      expect((await as(role).get('/api/coaches/me/athletes')).status).toBe(403);
    },
  );
});
