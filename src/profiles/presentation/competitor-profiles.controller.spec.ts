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
import { I_COMPETITOR_PROFILE_REPOSITORY } from '../application/ports/competitor-profile.repository';
import { I_PROFILE_REPOSITORY } from '../application/ports/profile.repository';
import { GetCompetitorProfileUseCase } from '../application/use-cases/get-competitor-profile.use-case';
import { SaveCompetitorProfileUseCase } from '../application/use-cases/save-competitor-profile.use-case';
import { Gender } from '../domain/enums/gender.enum';
import { Profile } from '../domain/profile.model';
import { FakeAccountDirectory } from '../testing/fake-account-directory';
import { FakeCompetitorProfileRepository } from '../testing/fake-competitor-profile.repository';
import { FakeProfileRepository } from '../testing/fake-profile.repository';
import { CompetitorProfilesController } from './competitor-profiles.controller';

const IDS: Record<UserRoles, string> = {
  [UserRoles.ADMIN]: '11111111-1111-4111-8111-111111111111',
  [UserRoles.JUDGE]: '22222222-2222-4222-8222-222222222222',
  [UserRoles.COACH]: '33333333-3333-4333-8333-333333333333',
  [UserRoles.ATHLETE]: '44444444-4444-4444-8444-444444444444',
};
const ATHLETE_ID = IDS[UserRoles.ATHLETE];
const COACH_ID = IDS[UserRoles.COACH];

interface ErrorResponse {
  statusCode: number;
  error: string;
}

/**
 * The real HTTP pipeline and the real RolesGuard; JwtAuthGuard signs the
 * request in as the role named in the `x-test-role` header.
 */
describe('CompetitorProfilesController', () => {
  let app: INestApplication<App>;
  let competitors: FakeCompetitorProfileRepository;

  beforeEach(async () => {
    competitors = new FakeCompetitorProfileRepository();
    const profiles = new FakeProfileRepository([
      Profile.restore({
        accountId: ATHLETE_ID,
        cedula: '00112345678',
        firstName: 'Ana',
        lastName: 'Pérez',
        gender: Gender.FEMALE,
        birthdate: '1995-04-30',
      }),
    ]);
    const directory = new FakeAccountDirectory(
      new Map(Object.values(UserRoles).map((role) => [IDS[role], role])),
      [{ accountId: COACH_ID, displayName: 'Gym Uno', isActive: true }],
    );
    const moduleRef = await Test.createTestingModule({
      controllers: [CompetitorProfilesController],
      providers: [
        GetCompetitorProfileUseCase,
        SaveCompetitorProfileUseCase,
        RolesGuard,
        { provide: I_COMPETITOR_PROFILE_REPOSITORY, useValue: competitors },
        { provide: I_PROFILE_REPOSITORY, useValue: profiles },
        { provide: I_ACCOUNT_DIRECTORY, useValue: directory },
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
    put: (path: string) =>
      request(app.getHttpServer()).put(path).set('x-test-role', role),
  });

  it('answers 404 until the athlete saves, then returns the details with the coach', async () => {
    const before = await as(UserRoles.ATHLETE).get(
      '/api/profiles/me/competitor',
    );
    expect(before.status).toBe(404);
    expect((before.body as ErrorResponse).error).toBe(
      'CompetitorProfileNotFoundException',
    );

    const saved = await as(UserRoles.ATHLETE)
      .put('/api/profiles/me/competitor')
      .send({ heightCm: 170, weightKg: 62.46, coachAccountId: COACH_ID });
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({
      accountId: ATHLETE_ID,
      heightCm: 170,
      weightKg: 62.5,
      coach: { accountId: COACH_ID, displayName: 'Gym Uno' },
    });

    const after = await as(UserRoles.ATHLETE).get(
      '/api/profiles/me/competitor',
    );
    expect(after.body).toEqual(saved.body);
  });

  it('clears a field sent as null and accepts an empty body', async () => {
    const saved = await as(UserRoles.ATHLETE)
      .put('/api/profiles/me/competitor')
      .send({ heightCm: null });

    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({
      accountId: ATHLETE_ID,
      heightCm: null,
      weightKg: null,
      coach: null,
    });
  });

  it.each([UserRoles.ADMIN, UserRoles.JUDGE, UserRoles.COACH])(
    'refuses %s on the own-details routes',
    async (role) => {
      expect((await as(role).get('/api/profiles/me/competitor')).status).toBe(
        403,
      );
      expect(
        (await as(role).put('/api/profiles/me/competitor').send({})).status,
      ).toBe(403);
    },
  );

  it.each([
    [{ heightCm: 50 }, 'InvalidHeightException'],
    [{ weightKg: 500 }, 'InvalidWeightException'],
    [{ coachAccountId: IDS[UserRoles.JUDGE] }, 'CoachNotAvailableException'],
  ])('answers 400 for %j', async (payload, error) => {
    const response = await as(UserRoles.ATHLETE)
      .put('/api/profiles/me/competitor')
      .send(payload);

    expect(response.status).toBe(400);
    expect((response.body as ErrorResponse).error).toBe(error);
  });

  it.each([
    { heightCm: 170.5 },
    { weightKg: 'heavy' },
    { coachAccountId: 'x' },
  ])('rejects the malformed body %j', async (payload) => {
    const response = await as(UserRoles.ATHLETE)
      .put('/api/profiles/me/competitor')
      .send(payload);

    expect(response.status).toBe(400);
  });

  describe('/profiles/:accountId/competitor', () => {
    it('lets an admin save and read an athlete’s details, audited', async () => {
      const path = `/api/profiles/${ATHLETE_ID}/competitor`;

      const saved = await as(UserRoles.ADMIN).put(path).send({ heightCm: 180 });
      expect(saved.status).toBe(200);
      expect((await as(UserRoles.ADMIN).get(path)).body).toEqual(saved.body);
      expect(competitors.audits).toEqual([
        {
          actorAccountId: IDS[UserRoles.ADMIN],
          targetAccountId: ATHLETE_ID,
          changedFields: ['heightCm'],
        },
      ]);
    });

    it('refuses a target that is not an athlete', async () => {
      const response = await as(UserRoles.ADMIN)
        .put(`/api/profiles/${COACH_ID}/competitor`)
        .send({});

      expect(response.status).toBe(400);
      expect((response.body as ErrorResponse).error).toBe(
        'NotAnAthleteException',
      );
    });

    it.each([UserRoles.JUDGE, UserRoles.COACH, UserRoles.ATHLETE])(
      'refuses %s',
      async (role) => {
        const path = `/api/profiles/${ATHLETE_ID}/competitor`;

        expect((await as(role).get(path)).status).toBe(403);
        expect((await as(role).put(path).send({})).status).toBe(403);
      },
    );

    it('answers 400 for a malformed id', async () => {
      const response = await as(UserRoles.ADMIN).get(
        '/api/profiles/not-a-uuid/competitor',
      );

      expect(response.status).toBe(400);
    });
  });
});
