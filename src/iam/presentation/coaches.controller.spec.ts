import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../configure-app';
import { I_COACH_DIRECTORY_REPOSITORY } from '../application/ports/coach-directory.repository';
import { ListActiveCoachesUseCase } from '../application/use-cases/list-active-coaches.use-case';
import { UserRoles } from '../domain/enums/user-roles.enums';
import { FakeCoachDirectoryRepository } from '../testing/fake-coach-directory.repository';
import { CoachesController } from './coaches.controller';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

describe('CoachesController', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CoachesController],
      providers: [
        ListActiveCoachesUseCase,
        RolesGuard,
        {
          provide: I_COACH_DIRECTORY_REPOSITORY,
          useValue: new FakeCoachDirectoryRepository([
            { accountId: 'c-1', displayName: 'Alfa Gym', isActive: true },
            { accountId: 'c-2', displayName: 'Beta Gym', isActive: false },
          ]),
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: unknown;
          }>();
          const role = req.headers['x-test-role'] as UserRoles;
          req.user = {
            id: 'me',
            email: 'me@fdff.test',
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

  it.each(Object.values(UserRoles))(
    'lists active coaches as id and display name for %s',
    async (role) => {
      const response = await request(app.getHttpServer())
        .get('/api/coaches')
        .set('x-test-role', role);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        { accountId: 'c-1', displayName: 'Alfa Gym' },
      ]);
    },
  );

  it('refuses a session that must change its password first', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/coaches')
      .set('x-test-role', UserRoles.ATHLETE)
      .set('x-test-must-change', 'yes');

    expect(response.status).toBe(403);
  });
});
