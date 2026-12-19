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

const PASSWORD = 'Competitor#Pass1';

interface Session {
  accessToken: string;
}

interface ErrorBody {
  error: string;
}

interface CompetitorBody {
  accountId: string;
  heightCm: number | null;
  weightKg: number | null;
  coach: { accountId: string; displayName: string } | null;
}

interface CoachBody {
  accountId: string;
  displayName: string;
}

const randomCedula = () =>
  Array.from({ length: 11 }, () => randomInt(10)).join('');

/**
 * Walks the competitor profile routes and GET /coaches against the real
 * AppModule: live Postgres (AddCompetitorProfiles migration applied), real
 * guards. Run with `npm run test:e2e`.
 *
 * Every account it creates has a unique email and is deleted afterwards; the
 * profiles go with them (ON DELETE CASCADE) and the audit rows are deleted by
 * target id.
 */
describe('Competitor profiles (e2e)', () => {
  const run = randomUUID().slice(0, 8);
  const who = ['athlete', 'admin', 'judge', 'coach', 'idleCoach'] as const;
  type Who = (typeof who)[number];
  const emails = Object.fromEntries(
    who.map((name) => [name, `e2e-comp-${name}-${run}@fdff.test`]),
  ) as Record<Who, string>;
  const ids = Object.fromEntries(
    who.map((name) => [name, randomUUID()]),
  ) as Record<Who, string>;
  const tokens = Object.fromEntries(who.map((name) => [name, ''])) as Record<
    Who,
    string
  >;
  const displayNames = {
    coach: `E2E Gym ${run}`,
    idleCoach: `E2E Idle ${run}`,
  };
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const http = () => request(app.getHttpServer());
  const bearer = (name: Who) => ({ Authorization: `Bearer ${tokens[name]}` });
  const ownPath = '/api/profiles/me/competitor';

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
    const roles: Record<Who, UserRoles> = {
      athlete: UserRoles.ATHLETE,
      admin: UserRoles.ADMIN,
      judge: UserRoles.JUDGE,
      coach: UserRoles.COACH,
      idleCoach: UserRoles.COACH,
    };
    for (const name of who) {
      const account = makeAccount({
        id: ids[name],
        email: emails[name],
        role: roles[name],
        passwordHash,
        // idleCoach stays PENDING: it must not be listed or selectable.
        status:
          name === 'idleCoach' ? AccountStatus.PENDING : AccountStatus.ACTIVE,
      });
      if (name === 'coach' || name === 'idleCoach') {
        await coaches.save(
          account,
          CoachProfile.create(ids[name], displayNames[name]),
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
    expect((await http().get(ownPath)).status).toBe(401);
    expect((await http().get('/api/coaches')).status).toBe(401);
  });

  it('1. lists active coaches only, as id and display name', async () => {
    const res = await http().get('/api/coaches').set(bearer('athlete'));

    expect(res.status).toBe(200);
    const list = res.body as CoachBody[];
    expect(list).toContainEqual({
      accountId: ids.coach,
      displayName: displayNames.coach,
    });
    expect(list.map((c) => c.accountId)).not.toContain(ids.idleCoach);
    expect(Object.keys(list[0]).sort()).toEqual(['accountId', 'displayName']);
  });

  it('2. answers 404 before anything is saved', async () => {
    const res = await http().get(ownPath).set(bearer('athlete'));

    expect(res.status).toBe(404);
    expect((res.body as ErrorBody).error).toBe(
      'CompetitorProfileNotFoundException',
    );
  });

  it('3. answers 409 until the account profile exists', async () => {
    const res = await http()
      .put(ownPath)
      .set(bearer('athlete'))
      .send({ heightCm: 170 });

    expect(res.status).toBe(409);
    expect((res.body as ErrorBody).error).toBe('ProfileRequiredException');
  });

  it('4. saves the details with a coach, rounds the weight, no audit', async () => {
    const cedula = randomCedula();
    const account = await http()
      .put('/api/profiles/me')
      .set(bearer('athlete'))
      .send({
        cedula,
        firstName: 'Ana',
        lastName: 'Pérez',
        gender: 'FEMALE',
        birthdate: '1995-04-30',
      });
    expect(account.status).toBe(200);

    const res = await http()
      .put(ownPath)
      .set(bearer('athlete'))
      .send({ heightCm: 170, weightKg: 62.46, coachAccountId: ids.coach });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      accountId: ids.athlete,
      heightCm: 170,
      weightKg: 62.5,
      coach: { accountId: ids.coach, displayName: displayNames.coach },
    });
    expect((await http().get(ownPath).set(bearer('athlete'))).body).toEqual(
      res.body,
    );
    const audit = await dataSource.query<unknown[]>(
      'SELECT 1 FROM profile_audit WHERE target_account_id = $1',
      [ids.athlete],
    );
    expect(audit).toHaveLength(0);
  });

  it('5. refuses a coach that is not active, an unknown id and bad ranges', async () => {
    const send = (body: object) =>
      http().put(ownPath).set(bearer('athlete')).send(body);

    const inactive = await send({ coachAccountId: ids.idleCoach });
    expect(inactive.status).toBe(400);
    expect((inactive.body as ErrorBody).error).toBe(
      'CoachNotAvailableException',
    );

    const unknown = await send({ coachAccountId: randomUUID() });
    expect((unknown.body as ErrorBody).error).toBe(
      'CoachNotAvailableException',
    );

    const tall = await send({ heightCm: 300 });
    expect((tall.body as ErrorBody).error).toBe('InvalidHeightException');
  });

  it('6. refuses roles other than athlete on the own route', async () => {
    for (const name of ['admin', 'judge', 'coach'] as const) {
      const res = await http().get(ownPath).set(bearer(name));
      expect(res.status).toBe(403);
    }
  });

  it('7. lets an admin edit an athlete’s details, audited by field name', async () => {
    const path = `/api/profiles/${ids.athlete}/competitor`;

    const res = await http()
      .put(path)
      .set(bearer('admin'))
      .send({ heightCm: 171, weightKg: 62.5, coachAccountId: ids.coach });

    expect(res.status).toBe(200);
    expect((res.body as CompetitorBody).heightCm).toBe(171);
    const audit = await dataSource.query<
      { changed_fields: string[]; actor_account_id: string }[]
    >(
      'SELECT changed_fields, actor_account_id FROM profile_audit WHERE target_account_id = $1',
      [ids.athlete],
    );
    expect(audit).toHaveLength(1);
    expect(audit[0].changed_fields).toEqual(['heightCm']);
    expect(audit[0].actor_account_id).toBe(ids.admin);
  });

  it('8. keeps the coach link when the coach is deactivated later', async () => {
    await dataSource.query(
      `UPDATE accounts SET status = 'INACTIVE' WHERE id = $1`,
      [ids.coach],
    );

    const res = await http()
      .put(ownPath)
      .set(bearer('athlete'))
      .send({ heightCm: 171, weightKg: 62.5, coachAccountId: ids.coach });

    expect(res.status).toBe(200);
    expect((res.body as CompetitorBody).coach?.accountId).toBe(ids.coach);
  });

  it('9. refuses a target that is not an athlete or does not exist', async () => {
    const judge = await http()
      .put(`/api/profiles/${ids.judge}/competitor`)
      .set(bearer('admin'))
      .send({});
    expect((judge.body as ErrorBody).error).toBe('NotAnAthleteException');

    const missing = await http()
      .put(`/api/profiles/${randomUUID()}/competitor`)
      .set(bearer('admin'))
      .send({});
    expect(missing.status).toBe(404);
  });

  it('10. refuses judges and athletes on the admin routes', async () => {
    const path = `/api/profiles/${ids.athlete}/competitor`;
    // Not the coach: test 8 deactivated it, so its token is refused with 401.
    for (const name of ['judge', 'athlete'] as const) {
      expect((await http().get(path).set(bearer(name))).status).toBe(403);
    }
  });
});
