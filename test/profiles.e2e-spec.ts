import { randomInt, randomUUID } from 'crypto';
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

const PASSWORD = 'Profile#Pass1';

interface Session {
  accessToken: string;
}

interface ErrorBody {
  error: string;
}

interface ProfileBody {
  accountId: string;
  cedula: string;
  firstName: string;
}

/** 11 random digits, so runs never collide with each other or real data. */
const randomCedula = () =>
  Array.from({ length: 11 }, () => randomInt(10)).join('');

/**
 * Walks the profile routes against the real AppModule: live Postgres (the
 * AddAccountProfiles migration applied), real guards, real bcrypt. Run with
 * `npm run test:e2e`.
 *
 * Every account it creates has a unique email and is deleted afterwards; the
 * profiles go with them (ON DELETE CASCADE) and the audit rows are deleted by
 * target id.
 */
describe('Account profiles (e2e)', () => {
  const run = randomUUID().slice(0, 8);
  const emails = {
    athlete: `e2e-profile-athlete-${run}@fdff.test`,
    other: `e2e-profile-other-${run}@fdff.test`,
    judge: `e2e-profile-judge-${run}@fdff.test`,
    admin: `e2e-profile-admin-${run}@fdff.test`,
  };
  const ids = {
    athlete: randomUUID(),
    other: randomUUID(),
    judge: randomUUID(),
    admin: randomUUID(),
  };
  const cedula = randomCedula();
  const tokens: Record<keyof typeof emails, string> = {
    athlete: '',
    other: '',
    judge: '',
    admin: '',
  };
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const profile = {
    cedula: `${cedula.slice(0, 3)}-${cedula.slice(3, 10)}-${cedula.slice(10)}`,
    firstName: 'Ana',
    lastName: 'Pérez',
    gender: 'FEMALE',
    birthdate: '1995-04-30',
  };

  const http = () => request(app.getHttpServer());
  const bearer = (who: keyof typeof emails) => ({
    Authorization: `Bearer ${tokens[who]}`,
  });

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
    const accounts = app.get<IAccountRepository>(I_ACCOUNT_REPOSITORY);
    const passwordHash = await hasher.hash(PASSWORD);
    const roles = {
      athlete: UserRoles.ATHLETE,
      other: UserRoles.ATHLETE,
      judge: UserRoles.JUDGE,
      admin: UserRoles.ADMIN,
    };
    for (const who of Object.keys(emails) as (keyof typeof emails)[]) {
      await accounts.save(
        makeAccount({
          id: ids[who],
          email: emails[who],
          role: roles[who],
          passwordHash,
        }),
      );
      const session = await http()
        .post('/api/auth/login')
        .send({ email: emails[who], password: PASSWORD });
      expect(session.status).toBe(200);
      tokens[who] = (session.body as Session).accessToken;
    }
  });

  afterAll(async () => {
    await dataSource.query(
      'DELETE FROM profile_audit WHERE target_account_id = ANY($1)',
      [Object.values(ids)],
    );
    await dataSource.query('DELETE FROM accounts WHERE id = ANY($1)', [
      Object.values(ids),
    ]);
    await app.close();
  });

  it('0. refuses a request without an access token', async () => {
    const res = await http().get('/api/profiles/me');

    expect(res.status).toBe(401);
  });

  it('1. answers 404 before the profile is complete', async () => {
    const res = await http().get('/api/profiles/me').set(bearer('athlete'));

    expect(res.status).toBe(404);
    expect((res.body as ErrorBody).error).toBe('ProfileNotFoundException');
  });

  it('2. saves the own profile with the cédula stored without hyphens, unaudited', async () => {
    const res = await http()
      .put('/api/profiles/me')
      .set(bearer('athlete'))
      .send(profile);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ accountId: ids.athlete, cedula });

    const rows = await dataSource.query<{ cedula: string }[]>(
      'SELECT cedula FROM account_profiles WHERE account_id = $1',
      [ids.athlete],
    );
    expect(rows).toEqual([{ cedula }]);
    const audits = await dataSource.query<unknown[]>(
      'SELECT 1 FROM profile_audit WHERE target_account_id = $1',
      [ids.athlete],
    );
    expect(audits).toHaveLength(0);

    const read = await http().get('/api/profiles/me').set(bearer('athlete'));
    expect(read.status).toBe(200);
    expect((read.body as ProfileBody).firstName).toBe('Ana');
  });

  it('3. refuses the same cédula for another account', async () => {
    const res = await http()
      .put('/api/profiles/me')
      .set(bearer('other'))
      .send({ ...profile, cedula });

    expect(res.status).toBe(400);
    expect((res.body as ErrorBody).error).toBe(
      'CedulaAlreadyRegisteredException',
    );
  });

  it('4. gives a judge the summary only, and no edit', async () => {
    const full = await http()
      .get(`/api/profiles/${ids.athlete}`)
      .set(bearer('judge'));
    expect(full.status).toBe(403);

    const summary = await http()
      .get(`/api/profiles/${ids.athlete}/summary`)
      .set(bearer('judge'));
    expect(summary.status).toBe(200);
    expect(summary.body).toMatchObject({
      accountId: ids.athlete,
      firstName: 'Ana',
      age: expect.any(Number) as number,
    });
    expect(summary.body).not.toHaveProperty('cedula');
    expect(summary.body).not.toHaveProperty('birthdate');

    const write = await http()
      .put(`/api/profiles/${ids.athlete}`)
      .set(bearer('judge'))
      .send(profile);
    expect(write.status).toBe(403);
    expect((write.body as ErrorBody).error).toBe('ForbiddenRoleException');
  });

  it('5. refuses an athlete reading another profile', async () => {
    const res = await http()
      .get(`/api/profiles/${ids.athlete}`)
      .set(bearer('other'));

    expect(res.status).toBe(403);
  });

  it('6. records an admin edit in the audit table, field names only', async () => {
    const res = await http()
      .put(`/api/profiles/${ids.athlete}`)
      .set(bearer('admin'))
      .send({ ...profile, firstName: 'Ana María' });

    expect(res.status).toBe(200);
    const audits = await dataSource.query<
      { actor_account_id: string; changed_fields: string[] }[]
    >(
      'SELECT actor_account_id, changed_fields FROM profile_audit WHERE target_account_id = $1',
      [ids.athlete],
    );
    expect(audits).toEqual([
      { actor_account_id: ids.admin, changed_fields: ['firstName'] },
    ]);
  });

  it('7. answers 404 when an admin saves for an account that does not exist', async () => {
    const res = await http()
      .put(`/api/profiles/${randomUUID()}`)
      .set(bearer('admin'))
      .send({ ...profile, cedula: randomCedula() });

    expect(res.status).toBe(404);
    expect((res.body as ErrorBody).error).toBe(
      'ProfileAccountNotFoundException',
    );
  });
});
