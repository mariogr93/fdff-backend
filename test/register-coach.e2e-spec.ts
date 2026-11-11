import { randomUUID } from 'crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/configure-app';
import {
  I_ACCOUNT_REPOSITORY,
  type IAccountRepository,
} from './../src/iam/application/ports/account.repository.interface';
import {
  I_PASSWORD_HASHER,
  type IPasswordHasherPort,
} from './../src/iam/application/ports/password-hasher.port';
import { UserRoles } from './../src/iam/domain/enums/user-roles.enums';
import { makeAccount } from './../src/iam/testing/account.fixture';

const PASSWORD = 'Coach#Pass1';
const NEXT = 'Coach#Pass2';
const ADMIN_PASSWORD = 'Admin#Pass1';

interface CoachBody {
  id: string;
  email: string;
  role: string;
  status: string;
  displayName: string;
}

interface Session {
  accessToken: string;
}

interface ErrorBody {
  error: string;
}

/**
 * Walks coach signup against the real AppModule: live Postgres (the
 * AddCoachRole migration applied), real guards, real bcrypt. Run with
 * `npm run test:e2e`.
 *
 * Every account it creates has a unique email and is deleted afterwards; the
 * coach profiles go with them (ON DELETE CASCADE). Throttle storage is
 * replaced because the steps exceed the signup and login limits.
 */
describe('Coach signup (e2e)', () => {
  const run = randomUUID().slice(0, 8);
  const coachEmail = `e2e-coach-${run}@fdff.test`;
  const otherEmail = `e2e-coach-other-${run}@fdff.test`;
  const adminEmail = `e2e-admin-${run}@fdff.test`;
  const displayName = `E2E Gym ${run}`;
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let coach: CoachBody;

  const http = () => request(app.getHttpServer());
  const login = (email: string, password: string) =>
    http().post('/api/auth/login').send({ email, password });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      // Counts every request as the first, so no limit is ever reached.
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: () =>
          Promise.resolve({
            totalHits: 1,
            timeToExpire: 60,
            isBlocked: false,
            timeToBlockExpire: 0,
          }),
      })
      .compile();

    app = configureApp(
      moduleRef.createNestApplication(),
    ) as INestApplication<App>;
    await app.init();
    dataSource = app.get(DataSource);

    const hasher = app.get<IPasswordHasherPort>(I_PASSWORD_HASHER);
    await app.get<IAccountRepository>(I_ACCOUNT_REPOSITORY).save(
      makeAccount({
        id: randomUUID(),
        email: adminEmail,
        role: UserRoles.ADMIN,
        passwordHash: await hasher.hash(ADMIN_PASSWORD),
      }),
    );
  });

  afterAll(async () => {
    await dataSource.query('DELETE FROM accounts WHERE email = ANY($1)', [
      [coachEmail, otherEmail, adminEmail],
    ]);
    await app.close();
  });

  it('1. creates a PENDING coach and stores its profile', async () => {
    const res = await http()
      .post('/api/auth/register-coach')
      .send({
        email: coachEmail,
        password: PASSWORD,
        displayName: `  ${displayName} `,
      });

    expect(res.status).toBe(201);
    coach = res.body as CoachBody;
    expect(coach).toMatchObject({
      email: coachEmail,
      role: 'COACH',
      status: 'PENDING',
      displayName,
    });

    const rows = await dataSource.query<{ display_name: string }[]>(
      'SELECT display_name FROM coach_profiles WHERE account_id = $1',
      [coach.id],
    );
    expect(rows).toEqual([{ display_name: displayName }]);
  });

  it('2. refuses the same display name in another case, and stores nothing', async () => {
    const res = await http().post('/api/auth/register-coach').send({
      email: otherEmail,
      password: PASSWORD,
      displayName: displayName.toUpperCase(),
    });

    expect(res.status).toBe(400);
    expect((res.body as ErrorBody).error).toBe(
      'CoachDisplayNameTakenException',
    );
    const rows = await dataSource.query<unknown[]>(
      'SELECT 1 FROM accounts WHERE email = $1',
      [otherEmail],
    );
    expect(rows).toHaveLength(0);
  });

  it('3. refuses a taken email', async () => {
    const res = await http()
      .post('/api/auth/register-coach')
      .send({
        email: coachEmail,
        password: PASSWORD,
        displayName: `Other ${displayName}`,
      });

    expect(res.status).toBe(400);
    expect((res.body as ErrorBody).error).toBe('AccountAlreadyExistsException');
  });

  it('4. keeps the coach out until an admin activates it', async () => {
    expect((await login(coachEmail, PASSWORD)).status).not.toBe(200);

    const admin = await login(adminEmail, ADMIN_PASSWORD);
    expect(admin.status).toBe(200);
    const activated = await http()
      .post(`/api/accounts/activate/${coach.id}`)
      .set('Authorization', `Bearer ${(admin.body as Session).accessToken}`);
    expect(activated.status).toBe(204);

    expect((await login(coachEmail, PASSWORD)).status).toBe(200);
  });

  it('5. lets an active coach change the password', async () => {
    const session = await login(coachEmail, PASSWORD);

    const res = await http()
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${(session.body as Session).accessToken}`)
      .send({ currentPassword: PASSWORD, newPassword: NEXT });

    expect(res.status).toBe(204);
  });

  it('6. refuses an admin creating a COACH through POST /accounts', async () => {
    const admin = await login(adminEmail, ADMIN_PASSWORD);

    const res = await http()
      .post('/api/accounts')
      .set('Authorization', `Bearer ${(admin.body as Session).accessToken}`)
      .send({ email: otherEmail, password: PASSWORD, role: 'COACH' });

    expect(res.status).toBe(400);
  });
});
