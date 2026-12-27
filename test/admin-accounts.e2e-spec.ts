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

const ADMIN_PASSWORD = 'Admin#Pass1';
const NEXT_PASSWORD = 'Judge#New9pass';

interface Session {
  accessToken: string;
  mustChangePassword: boolean;
}
interface ErrorBody {
  error: string;
}
interface CreatedBody {
  id: string;
  temporaryPassword: string;
}

/**
 * An admin creates judge accounts against the real AppModule: live Postgres,
 * real guards, real bcrypt. Run with `npm run test:e2e`. Everything it creates
 * is deleted afterwards.
 */
describe('Admin-created accounts (e2e)', () => {
  const run = randomUUID().slice(0, 8);
  const adminId = randomUUID();
  const adminEmail = `e2e-accounts-admin-${run}@fdff.test`;
  const judgeEmail = `e2e-accounts-judge-${run}@fdff.test`;
  const secondEmail = `e2e-accounts-second-${run}@fdff.test`;
  let adminToken = '';
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const http = () => request(app.getHttpServer());
  const login = (email: string, password: string) =>
    http().post('/api/auth/login').send({ email, password });
  const create = (body: Record<string, unknown>) =>
    http()
      .post('/api/accounts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(body);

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
        id: adminId,
        email: adminEmail,
        role: UserRoles.ADMIN,
        passwordHash: await hasher.hash(ADMIN_PASSWORD),
      }),
    );
    const session = await login(adminEmail, ADMIN_PASSWORD);
    adminToken = (session.body as Session).accessToken;
  });

  afterAll(async () => {
    await dataSource.query('DELETE FROM accounts WHERE email = ANY($1)', [
      [adminEmail, judgeEmail, secondEmail],
    ]);
    await app.close();
  });

  it('1. refuses a password chosen by the admin', async () => {
    const res = await create({
      email: judgeEmail,
      role: 'JUDGE',
      password: 'Judge#Pass1',
    });

    expect(res.status).toBe(400);
  });

  it('2. a new judge signs in with the temporary password and must change it', async () => {
    const created = await create({ email: judgeEmail, role: 'JUDGE' });
    expect(created.status).toBe(201);
    const { temporaryPassword } = created.body as CreatedBody;
    expect(temporaryPassword).toMatch(/^Fdff\$[A-Z][a-z]+\d{4}$/);

    // Anyone can ask for a reset; it must not cancel the password handed over.
    const forgot = await http()
      .post('/api/auth/forgot-password')
      .send({ email: judgeEmail });
    expect(forgot.status).toBe(202);

    const first = await login(judgeEmail, temporaryPassword);
    expect(first.status).toBe(200);
    expect((first.body as Session).mustChangePassword).toBe(true);
    const auth = {
      Authorization: `Bearer ${(first.body as Session).accessToken}`,
    };

    const blocked = await http().get('/api/profiles/me').set(auth);
    expect(blocked.status).toBe(403);
    expect((blocked.body as ErrorBody).error).toBe(
      'PasswordChangeRequiredException',
    );

    const changed = await http()
      .post('/api/auth/change-password')
      .set(auth)
      .send({ currentPassword: temporaryPassword, newPassword: NEXT_PASSWORD });
    expect(changed.status).toBe(204);

    const free = await login(judgeEmail, NEXT_PASSWORD);
    expect(free.status).toBe(200);
    expect((free.body as Session).mustChangePassword).toBe(false);
  });

  it('3. a second sign-in with the temporary password deactivates the account', async () => {
    const created = await create({ email: secondEmail, role: 'JUDGE' });
    const { temporaryPassword } = created.body as CreatedBody;
    expect((await login(secondEmail, temporaryPassword)).status).toBe(200);

    const again = await login(secondEmail, temporaryPassword);

    expect(again.status).toBe(401);
    expect((again.body as ErrorBody).error).toBe(
      'TemporaryPasswordAlreadyUsedException',
    );
    const rows = await dataSource.query<{ status: string }[]>(
      'SELECT status FROM accounts WHERE email = $1',
      [secondEmail],
    );
    expect(rows[0].status).toBe('INACTIVE');
  });
});
