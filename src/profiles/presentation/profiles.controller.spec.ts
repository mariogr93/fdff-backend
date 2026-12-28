import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../configure-app';
import type { AuthenticatedUser } from '../../iam/application/ports/authenticated-user';
import { UserRoles } from '../../iam/domain/enums/user-roles.enums';
import { JwtAuthGuard } from '../../iam/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../iam/presentation/guards/roles.guard';
import { I_JUDGE_PROFILE_REPOSITORY } from '../application/ports/judge-profile.repository';
import { I_PROFILE_REPOSITORY } from '../application/ports/profile.repository';
import { GetProfileUseCase } from '../application/use-cases/get-profile.use-case';
import { SaveProfileUseCase } from '../application/use-cases/save-profile.use-case';
import { FakeJudgeProfileRepository } from '../testing/fake-judge-profile.repository';
import { FakeProfileRepository } from '../testing/fake-profile.repository';
import { ProfilesController } from './profiles.controller';

const IDS: Record<UserRoles, string> = {
  [UserRoles.ADMIN]: '11111111-1111-4111-8111-111111111111',
  [UserRoles.JUDGE]: '22222222-2222-4222-8222-222222222222',
  [UserRoles.COACH]: '33333333-3333-4333-8333-333333333333',
  [UserRoles.ATHLETE]: '44444444-4444-4444-8444-444444444444',
};
const ATHLETE_ID = IDS[UserRoles.ATHLETE];
const MISSING_ID = '55555555-5555-4555-8555-555555555555';

const body = {
  cedula: '001-1234567-8',
  firstName: 'Ana',
  lastName: 'Pérez',
  gender: 'FEMALE',
  birthdate: '1995-04-30',
};

interface ErrorResponse {
  statusCode: number;
  error: string;
}

/**
 * The real HTTP pipeline (validation pipe, DomainExceptionFilter) and the real
 * RolesGuard. JwtAuthGuard is replaced by one that signs the request in as the
 * role named in the `x-test-role` header, so authorization is what is tested.
 */
describe('ProfilesController', () => {
  let app: INestApplication<App>;
  let repo: FakeProfileRepository;

  beforeEach(async () => {
    repo = new FakeProfileRepository([], new Set(Object.values(IDS)));
    const moduleRef = await Test.createTestingModule({
      controllers: [ProfilesController],
      providers: [
        GetProfileUseCase,
        SaveProfileUseCase,
        RolesGuard,
        { provide: I_PROFILE_REPOSITORY, useValue: repo },
        {
          provide: I_JUDGE_PROFILE_REPOSITORY,
          useValue: new FakeJudgeProfileRepository(repo),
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
            mustChangePassword: req.headers['x-test-must-change'] === 'yes',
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

  describe('/profiles/me', () => {
    it.each(Object.values(UserRoles))(
      'lets %s save and read its own profile',
      async (role) => {
        const before = await as(role).get('/api/profiles/me');
        expect(before.status).toBe(404);
        expect((before.body as ErrorResponse).error).toBe(
          'ProfileNotFoundException',
        );

        const saved = await as(role).put('/api/profiles/me').send(body);
        expect(saved.status).toBe(200);
        expect(saved.body).toEqual({
          accountId: IDS[role],
          cedula: '00112345678',
          firstName: 'Ana',
          lastName: 'Pérez',
          gender: 'FEMALE',
          birthdate: '1995-04-30',
          phone: null,
        });

        const after = await as(role).get('/api/profiles/me');
        expect(after.status).toBe(200);
        expect(repo.audits).toEqual([]);
      },
    );

    it('refuses a session that must change its password first', async () => {
      const res = await as(UserRoles.ATHLETE)
        .get('/api/profiles/me')
        .set('x-test-must-change', 'yes');

      expect(res.status).toBe(403);
      expect((res.body as ErrorResponse).error).toBe(
        'PasswordChangeRequiredException',
      );
    });

    it.each([
      ['an unknown field', { ...body, categories: ['x'] }],
      ['a missing cédula', { ...body, cedula: undefined }],
      ['an unknown gender', { ...body, gender: 'OTHER' }],
      ['a birthdate with a time', { ...body, birthdate: '1995-04-30T00:00Z' }],
    ])('answers 400 to %s', async (_label, payload) => {
      const res = await as(UserRoles.ATHLETE)
        .put('/api/profiles/me')
        .send(payload);

      expect(res.status).toBe(400);
      expect((res.body as ErrorResponse).error).toBe('Bad Request');
    });

    it.each([
      ['InvalidCedulaException', { cedula: '0011234567' }],
      ['InvalidBirthdateException', { birthdate: '2001-02-29' }],
      ['InvalidProfileNameException', { firstName: '   ' }],
      ['InvalidPhoneException', { phone: '123' }],
    ])('answers 400 %s', async (error, overrides) => {
      const res = await as(UserRoles.ATHLETE)
        .put('/api/profiles/me')
        .send({ ...body, ...overrides });

      expect(res.status).toBe(400);
      expect((res.body as ErrorResponse).error).toBe(error);
    });

    it('refuses a cédula another account uses', async () => {
      await as(UserRoles.COACH).put('/api/profiles/me').send(body);

      const res = await as(UserRoles.ATHLETE)
        .put('/api/profiles/me')
        .send({ ...body, cedula: '00112345678' });

      expect(res.status).toBe(400);
      expect((res.body as ErrorResponse).error).toBe(
        'CedulaAlreadyRegisteredException',
      );
    });
  });

  describe('/profiles/:accountId', () => {
    beforeEach(async () => {
      await as(UserRoles.ATHLETE).put('/api/profiles/me').send(body);
    });

    it('lets an admin read the full profile', async () => {
      const res = await as(UserRoles.ADMIN).get(`/api/profiles/${ATHLETE_ID}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        accountId: ATHLETE_ID,
        cedula: '00112345678',
        birthdate: '1995-04-30',
      });
    });

    it.each([UserRoles.JUDGE, UserRoles.COACH, UserRoles.ATHLETE])(
      'refuses %s reading another full profile',
      async (role) => {
        const res = await as(role).get(`/api/profiles/${ATHLETE_ID}`);

        expect(res.status).toBe(403);
        expect((res.body as ErrorResponse).error).toBe(
          'ForbiddenRoleException',
        );
      },
    );

    it.each([UserRoles.ADMIN, UserRoles.JUDGE])(
      'gives %s the summary: age instead of birthdate, no cédula',
      async (role) => {
        const res = await as(role).get(`/api/profiles/${ATHLETE_ID}/summary`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
          accountId: ATHLETE_ID,
          firstName: 'Ana',
          lastName: 'Pérez',
          gender: 'FEMALE',
          age: expect.any(Number) as number,
          phone: null,
        });
      },
    );

    it.each([UserRoles.COACH, UserRoles.ATHLETE])(
      'refuses %s reading another summary',
      async (role) => {
        const res = await as(role).get(`/api/profiles/${ATHLETE_ID}/summary`);

        expect(res.status).toBe(403);
      },
    );

    it('lets an admin edit any profile, and audits it', async () => {
      const res = await as(UserRoles.ADMIN)
        .put(`/api/profiles/${ATHLETE_ID}`)
        .send({ ...body, lastName: 'Gómez' });

      expect(res.status).toBe(200);
      expect(repo.audits).toEqual([
        {
          actorAccountId: IDS[UserRoles.ADMIN],
          targetAccountId: ATHLETE_ID,
          changedFields: ['lastName'],
        },
      ]);
    });

    it('does not audit an admin editing their own profile by id', async () => {
      const res = await as(UserRoles.ADMIN)
        .put(`/api/profiles/${IDS[UserRoles.ADMIN]}`)
        .send({ ...body, cedula: '40212345678' });

      expect(res.status).toBe(200);
      expect(repo.audits).toEqual([]);
    });

    it.each([UserRoles.JUDGE, UserRoles.COACH, UserRoles.ATHLETE])(
      'refuses %s editing a profile by id',
      async (role) => {
        const res = await as(role)
          .put(`/api/profiles/${ATHLETE_ID}`)
          .send(body);

        expect(res.status).toBe(403);
        expect(repo.audits).toEqual([]);
      },
    );

    it('answers 404 for an account without a profile', async () => {
      const res = await as(UserRoles.ADMIN).get(`/api/profiles/${MISSING_ID}`);

      expect(res.status).toBe(404);
      expect((res.body as ErrorResponse).error).toBe(
        'ProfileNotFoundException',
      );
    });

    it('answers 404 when an admin saves for an account that does not exist', async () => {
      const res = await as(UserRoles.ADMIN)
        .put(`/api/profiles/${MISSING_ID}`)
        .send({ ...body, cedula: '40212345678' });

      expect(res.status).toBe(404);
      expect((res.body as ErrorResponse).error).toBe(
        'ProfileAccountNotFoundException',
      );
    });

    it('answers 400 to a malformed id', async () => {
      const res = await as(UserRoles.ADMIN).get('/api/profiles/not-a-uuid');

      expect(res.status).toBe(400);
    });
  });
});
