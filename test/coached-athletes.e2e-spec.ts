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
  I_COACH_REGISTRATION_REPOSITORY,
  type ICoachRegistrationRepository,
} from './../src/iam/application/ports/coach-registration.repository';
import {
  I_PASSWORD_HASHER,
  type IPasswordHasherPort,
} from './../src/iam/application/ports/password-hasher.port';
import { CoachProfile } from './../src/iam/domain/coach-profile.model';
import { AccountStatus } from './../src/iam/domain/enums/account-status.enum';
import { UserRoles } from './../src/iam/domain/enums/user-roles.enums';
import { makeAccount } from './../src/iam/testing/account.fixture';

const PASSWORD = 'Coached#Pass1';
const NEXT_PASSWORD = 'Brand#New9pass';

interface Session {
  accessToken: string;
  mustChangePassword: boolean;
}
interface ErrorBody {
  error: string;
}
interface CreatedBody {
  accountId: string;
  email: string;
  temporaryPassword: string;
}
interface ListedBody {
  accountId: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
}
interface CompetitorBody {
  heightCm: number | null;
  weightKg: number | null;
  coach: { accountId: string; displayName: string } | null;
}

const randomCedula = () =>
  Array.from({ length: 11 }, () => randomInt(10)).join('');

/**
 * A coach creates an athlete against the real AppModule: live Postgres, real
 * guards. The athlete signs in with the temporary password, is restricted,
 * changes it and finds the profiles already filled in. Run with
 * `npm run test:e2e`. Everything it creates is deleted afterwards.
 */
describe('Coached athletes (e2e)', () => {
  const run = randomUUID().slice(0, 8);
  const who = ['coach', 'otherCoach', 'idleCoach', 'admin'] as const;
  type Who = (typeof who)[number];
  const emails = Object.fromEntries(
    who.map((name) => [
      name,
      // Lower case: login normalizes the email, so a mixed-case stored one never matches.
      `e2e-coached-${name}-${run}@fdff.test`.toLowerCase(),
    ]),
  ) as Record<Who, string>;
  const ids = Object.fromEntries(
    who.map((name) => [name, randomUUID()]),
  ) as Record<Who, string>;
  const tokens = Object.fromEntries(who.map((name) => [name, ''])) as Record<
    Who,
    string
  >;
  const athleteEmail = `e2e-coached-athlete-${run}@fdff.test`;
  const cedula = randomCedula();
  let athleteId = '';
  let temporaryPassword = '';
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const http = () => request(app.getHttpServer());
  const bearer = (name: Who) => ({ Authorization: `Bearer ${tokens[name]}` });
  const path = '/api/coaches/me/athletes';
  const body = (overrides: Record<string, unknown> = {}) => ({
    email: athleteEmail,
    cedula,
    firstName: 'Ana',
    lastName: 'Pérez',
    gender: 'FEMALE',
    birthdate: '1995-04-30',
    heightCm: 170,
    weightKg: 62.5,
    ...overrides,
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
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
    const coaches = app.get<ICoachRegistrationRepository>(
      I_COACH_REGISTRATION_REPOSITORY,
    );
    const passwordHash = await hasher.hash(PASSWORD);
    for (const name of who) {
      const isCoach = name !== 'admin';
      const account = makeAccount({
        id: ids[name],
        email: emails[name],
        role: isCoach ? UserRoles.COACH : UserRoles.ADMIN,
        passwordHash,
        status:
          name === 'idleCoach' ? AccountStatus.PENDING : AccountStatus.ACTIVE,
      });
      if (isCoach) {
        await coaches.save(
          account,
          CoachProfile.create(ids[name], `E2E ${name} ${run}`),
        );
      } else {
        await accounts.save(account);
      }
      if (name !== 'idleCoach') {
        const session = await http()
          .post('/api/auth/login')
          .send({ email: emails[name], password: PASSWORD });
        expect(session.status).toBe(200);
        tokens[name] = (session.body as Session).accessToken;
      }
    }
  });

  afterAll(async () => {
    const targets = [...Object.values(ids), athleteId].filter(Boolean);
    await dataSource.query(
      'DELETE FROM profile_audit WHERE target_account_id = ANY($1)',
      [targets],
    );
    await dataSource.query('DELETE FROM accounts WHERE id = ANY($1)', [
      targets,
    ]);
    await app.close();
  });

  it('0. refuses a request without an access token, and other roles', async () => {
    expect((await http().post(path).send(body())).status).toBe(401);
    expect((await http().get(path)).status).toBe(401);
    const asAdmin = await http().post(path).set(bearer('admin')).send(body());
    expect(asAdmin.status).toBe(403);
    expect((asAdmin.body as ErrorBody).error).toBe('ForbiddenRoleException');
  });

  it('1. rejects invalid data and creates nothing', async () => {
    for (const bad of [
      body({ cedula: '123' }),
      body({ email: 'not-an-email' }),
      body({ heightCm: 50 }),
      body({ gender: 'OTHER' }),
    ]) {
      const res = await http().post(path).set(bearer('coach')).send(bad);
      expect(res.status).toBe(400);
    }
    const rows: unknown[] = await dataSource.query(
      'SELECT 1 FROM accounts WHERE email = $1',
      [athleteEmail],
    );
    expect(rows).toHaveLength(0);
  });

  it('2. a coach creates an athlete and gets the temporary password once', async () => {
    const res = await http().post(path).set(bearer('coach')).send(body());

    expect(res.status).toBe(201);
    const created = res.body as CreatedBody;
    expect(created.email).toBe(athleteEmail);
    expect(created.temporaryPassword).toMatch(/^Fdff\$[A-Z][a-z]+\d{4}$/);
    athleteId = created.accountId;
    temporaryPassword = created.temporaryPassword;
  });

  it('3. the audit row names fields and the coach as actor, never values', async () => {
    const rows = await dataSource.query<
      { actor_account_id: string; changed_fields: string[] }[]
    >(
      'SELECT actor_account_id, changed_fields FROM profile_audit WHERE target_account_id = $1',
      [athleteId],
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].actor_account_id).toBe(ids.coach);
    expect(rows[0].changed_fields).toEqual(
      expect.arrayContaining(['cedula', 'heightCm', 'coachAccountId']),
    );
    expect(JSON.stringify(rows)).not.toContain(cedula);
  });

  it('4. a taken cédula or email is refused, and the coach can see only their own athletes', async () => {
    const sameCedula = await http()
      .post(path)
      .set(bearer('otherCoach'))
      .send(body({ email: `other-${athleteEmail}` }));
    expect(sameCedula.status).toBe(400);
    expect((sameCedula.body as ErrorBody).error).toBe(
      'CedulaAlreadyRegisteredException',
    );

    const sameEmail = await http()
      .post(path)
      .set(bearer('otherCoach'))
      .send(body({ cedula: randomCedula() }));
    expect(sameEmail.status).toBe(400);
    expect((sameEmail.body as ErrorBody).error).toBe(
      'AccountAlreadyExistsException',
    );

    const mine = await http().get(path).set(bearer('coach'));
    expect(mine.status).toBe(200);
    expect(mine.body).toEqual([
      {
        accountId: athleteId,
        email: athleteEmail,
        firstName: 'Ana',
        lastName: 'Pérez',
        status: 'ACTIVE',
      } satisfies ListedBody,
    ]);
    const theirs = await http().get(path).set(bearer('otherCoach'));
    expect(theirs.body).toEqual([]);
  });

  it('5. the athlete signs in with the temporary password, restricted, then changes it', async () => {
    const first = await http()
      .post('/api/auth/login')
      .send({ email: athleteEmail, password: temporaryPassword });
    expect(first.status).toBe(200);
    expect((first.body as Session).mustChangePassword).toBe(true);
    const token = (first.body as Session).accessToken;

    const blocked = await http()
      .get('/api/profiles/me')
      .set('Authorization', `Bearer ${token}`);
    expect(blocked.status).toBe(403);
    expect((blocked.body as ErrorBody).error).toBe(
      'PasswordChangeRequiredException',
    );

    const changed = await http()
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: temporaryPassword, newPassword: NEXT_PASSWORD });
    expect(changed.status).toBe(204);

    const free = await http()
      .post('/api/auth/login')
      .send({ email: athleteEmail, password: NEXT_PASSWORD });
    expect(free.status).toBe(200);
    expect((free.body as Session).mustChangePassword).toBe(false);

    // The profiles were filled in by the coach: no profile gate for this athlete.
    const auth = {
      Authorization: `Bearer ${(free.body as Session).accessToken}`,
    };
    const profile = await http().get('/api/profiles/me').set(auth);
    expect(profile.status).toBe(200);
    const competitor = await http()
      .get('/api/profiles/me/competitor')
      .set(auth);
    expect(competitor.status).toBe(200);
    const details = competitor.body as CompetitorBody;
    expect(details.heightCm).toBe(170);
    expect(details.weightKg).toBe(62.5);
    expect(details.coach?.accountId).toBe(ids.coach);
  });

  it('6. a coach that is not active cannot create athletes', async () => {
    // idleCoach is PENDING and cannot sign in, so deactivate the active one.
    await dataSource.query(
      "UPDATE accounts SET status = 'INACTIVE', token_version = token_version + 1 WHERE id = $1",
      [ids.otherCoach],
    );
    const res = await http()
      .post(path)
      .set(bearer('otherCoach'))
      .send(
        body({
          email: `third-${athleteEmail}`,
          cedula: randomCedula(),
        }),
      );
    expect([401, 400]).toContain(res.status);
    const rows: unknown[] = await dataSource.query(
      'SELECT 1 FROM accounts WHERE email = $1',
      [`third-${athleteEmail}`],
    );
    expect(rows).toHaveLength(0);
  });
});
