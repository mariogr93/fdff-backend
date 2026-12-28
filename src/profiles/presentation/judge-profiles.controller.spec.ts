import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../configure-app';
import type { AuthenticatedUser } from '../../iam/application/ports/authenticated-user';
import { UserRoles } from '../../iam/domain/enums/user-roles.enums';
import { JwtAuthGuard } from '../../iam/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../iam/presentation/guards/roles.guard';
import { GetJudgeProfileUseCase } from '../application/use-cases/get-judge-profile.use-case';
import { ListJudgeAccountsUseCase } from '../application/use-cases/list-judge-accounts.use-case';
import { SaveJudgeProfileUseCase } from '../application/use-cases/save-judge-profile.use-case';
import { SetJudgeVisibilityUseCase } from '../application/use-cases/set-judge-visibility.use-case';
import { JudgeProfile } from '../domain/judge-profile.model';
import { JudgeProfilesController } from './judge-profiles.controller';

const ID = '11111111-1111-4111-8111-111111111111';
const record = {
  judge: JudgeProfile.restore({
    accountId: ID,
    judgeSinceYear: 2010,
    bio: 'Juez.',
    showInPublicDirectory: true,
  }),
  slug: 'ana-perez',
  hiddenByAdmin: false,
};

/** Real RolesGuard; JwtAuthGuard signs in as the `x-test-role` header. */
describe('JudgeProfilesController', () => {
  let app: INestApplication<App>;
  const save = jest.fn(() => Promise.resolve(record));
  const visibility = jest.fn(() => Promise.resolve());
  const stub = () =>
    Promise.resolve({ data: [], total: 0, page: 1, limit: 20 });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [JudgeProfilesController],
      providers: [
        RolesGuard,
        {
          provide: GetJudgeProfileUseCase,
          useValue: { execute: () => Promise.resolve(record) },
        },
        { provide: SaveJudgeProfileUseCase, useValue: { execute: save } },
        { provide: ListJudgeAccountsUseCase, useValue: { execute: stub } },
        {
          provide: SetJudgeVisibilityUseCase,
          useValue: { execute: visibility },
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
            id: ID,
            email: 'x@fdff.test',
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

  afterAll(() => app.close());

  const as = (role: UserRoles) => ({
    get: (path: string) =>
      request(app.getHttpServer()).get(path).set('x-test-role', role),
    put: (path: string) =>
      request(app.getHttpServer()).put(path).set('x-test-role', role),
  });
  const own = '/api/profiles/me/judge';
  const visibilityPath = `/api/profiles/${ID}/judge/visibility`;

  it('lets a judge read and save their own data, saved as their own', async () => {
    const res = await as(UserRoles.JUDGE)
      .put(own)
      .send({ showInPublicDirectory: true, bio: 'Juez.' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      slug: 'ana-perez',
      judgeSinceYear: 2010,
      bio: 'Juez.',
      showInPublicDirectory: true,
      hiddenByAdmin: false,
    });
    expect(save).toHaveBeenCalledWith({
      accountId: ID,
      showInPublicDirectory: true,
      bio: 'Juez.',
    });
    expect((await as(UserRoles.JUDGE).get(own)).body).toEqual(res.body);
  });

  it.each([
    {},
    { showInPublicDirectory: 'yes' },
    { showInPublicDirectory: true, judgeSinceYear: '2010' },
    { showInPublicDirectory: true, hiddenByAdmin: false },
  ])('rejects the body %j', async (body) => {
    expect((await as(UserRoles.JUDGE).put(own).send(body)).status).toBe(400);
  });

  it.each([UserRoles.ADMIN, UserRoles.COACH, UserRoles.ATHLETE])(
    'refuses %s on the judge’s own routes',
    async (role) => {
      expect((await as(role).get(own)).status).toBe(403);
      expect((await as(role).put(own).send({})).status).toBe(403);
    },
  );

  it.each([UserRoles.JUDGE, UserRoles.COACH, UserRoles.ATHLETE])(
    'refuses %s on the admin routes',
    async (role) => {
      expect((await as(role).get('/api/profiles/judges')).status).toBe(403);
      expect(
        (await as(role).put(visibilityPath).send({ hidden: true })).status,
      ).toBe(403);
    },
  );

  it('lets an admin list and hide', async () => {
    expect((await as(UserRoles.ADMIN).get('/api/profiles/judges')).status).toBe(
      200,
    );
    const res = await as(UserRoles.ADMIN)
      .put(visibilityPath)
      .send({ hidden: true });

    expect(res.status).toBe(204);
    expect(visibility).toHaveBeenCalledWith({
      actorAccountId: ID,
      accountId: ID,
      hidden: true,
    });
  });
});
