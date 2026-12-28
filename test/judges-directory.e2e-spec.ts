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

const PASSWORD = 'Judges#Pass1';

interface Session {
  accessToken: string;
}
interface ErrorBody {
  error: string;
}
interface PublicJudge {
  slug: string;
  firstName: string;
  lastName: string;
  judgeSinceYear: number | null;
  bio: string | null;
}
interface Page<T> {
  data: T[];
  total: number;
}

const randomCedula = () =>
  Array.from({ length: 11 }, () => randomInt(10)).join('');

/**
 * The judges directory against the real AppModule: live Postgres (the
 * AddJudgeProfiles migration applied), real guards. Run with
 * `npm run test:e2e`. Everything it creates is deleted afterwards.
 */
describe('Judges directory (e2e)', () => {
  const run = randomUUID().slice(0, 8);
  const who = ['admin', 'athlete', 'ana', 'twin', 'luis'] as const;
  type Who = (typeof who)[number];
  const emails = Object.fromEntries(
    who.map((name) => [name, `e2e-judges-${name}-${run}@fdff.test`]),
  ) as Record<Who, string>;
  const ids = Object.fromEntries(
    who.map((name) => [name, randomUUID()]),
  ) as Record<Who, string>;
  const tokens = Object.fromEntries(who.map((name) => [name, ''])) as Record<
    Who,
    string
  >;
  const cedulas = Object.fromEntries(
    who.map((name) => [name, randomCedula()]),
  ) as Record<Who, string>;
  const slug = `ana-perez-${run}`;
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const http = () => request(app.getHttpServer());
  const bearer = (name: Who) => ({ Authorization: `Bearer ${tokens[name]}` });
  const login = async (name: Who) => {
    const session = await http()
      .post('/api/auth/login')
      .send({ email: emails[name], password: PASSWORD });
    expect(session.status).toBe(200);
    tokens[name] = (session.body as Session).accessToken;
  };
  const saveProfile = (name: Who, firstName: string, lastName: string) =>
    http().put('/api/profiles/me').set(bearer(name)).send({
      cedula: cedulas[name],
      firstName,
      lastName,
      gender: 'FEMALE',
      birthdate: '1985-04-30',
      phone: '809-555-0100',
    });
  const saveJudge = (name: Who, body: Record<string, unknown> = {}) =>
    http()
      .put('/api/profiles/me/judge')
      .set(bearer(name))
      .send({ showInPublicDirectory: true, ...body });
  const publicPage = (judgeSlug: string) =>
    http().get(`/api/judges/${judgeSlug}`);
  const listed = async () => {
    const res = await http().get('/api/judges?limit=100');
    expect(res.status).toBe(200);
    return (res.body as Page<PublicJudge>).data.map((judge) => judge.slug);
  };
  const setHidden = (hidden: boolean) =>
    http()
      .put(`/api/profiles/${ids.ana}/judge/visibility`)
      .set(bearer('admin'))
      .send({ hidden });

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
      admin: UserRoles.ADMIN,
      athlete: UserRoles.ATHLETE,
      ana: UserRoles.JUDGE,
      twin: UserRoles.JUDGE,
      luis: UserRoles.JUDGE,
    };
    for (const name of who) {
      await accounts.save(
        makeAccount({
          id: ids[name],
          email: emails[name],
          role: roles[name],
          passwordHash,
        }),
      );
      await login(name);
    }
  });

  afterAll(async () => {
    const targets = Object.values(ids);
    await dataSource.query(
      'DELETE FROM profile_audit WHERE target_account_id = ANY($1)',
      [targets],
    );
    await dataSource.query('DELETE FROM accounts WHERE id = ANY($1)', [
      targets,
    ]);
    await app.close();
  });

  it('1. guards everything but the two public routes', async () => {
    expect((await http().get('/api/profiles/me/judge')).status).toBe(401);
    expect((await http().get('/api/profiles/judges')).status).toBe(401);
    expect((await setHidden(true).set('Authorization', '')).status).toBe(401);
    for (const name of ['athlete', 'admin'] as const) {
      expect((await saveJudge(name)).status).toBe(403);
    }
    const asJudge = await http().get('/api/profiles/judges').set(bearer('ana'));
    expect(asJudge.status).toBe(403);
    expect((await http().get('/api/judges')).status).toBe(200);
    expect((await http().get('/api/judges?limit=101')).status).toBe(400);
  });

  it('2. needs an account profile before judge data', async () => {
    const res = await saveJudge('ana');

    expect(res.status).toBe(409);
    expect((res.body as ErrorBody).error).toBe('ProfileRequiredException');
  });

  it('3. publishes a judge only after opting in, with public fields only', async () => {
    expect((await saveProfile('ana', 'Ana', `Pérez ${run}`)).status).toBe(200);
    const quiet = await saveJudge('ana', { showInPublicDirectory: false });
    expect(quiet.status).toBe(200);
    expect((await publicPage(slug)).status).toBe(404);
    expect(await listed()).not.toContain(slug);

    const saved = await saveJudge('ana', {
      judgeSinceYear: 2012,
      bio: 'Juez nacional.',
    });
    expect(saved.status).toBe(200);

    const expected = {
      slug,
      firstName: 'Ana',
      lastName: `Pérez ${run}`,
      judgeSinceYear: 2012,
      bio: 'Juez nacional.',
    };
    const anonymous = await publicPage(slug);
    expect(anonymous.status).toBe(200);
    expect(anonymous.body).toEqual(expected);
    const signedIn = await publicPage(slug).set(bearer('athlete'));
    expect(signedIn.body).toEqual(expected);
    expect(await listed()).toContain(slug);
  });

  it('4. orders by last name and pages', async () => {
    await saveProfile('luis', 'Luis', `Zz ${run}`);
    expect((await saveJudge('luis')).status).toBe(200);

    const all = await listed();
    expect(all.indexOf(slug)).toBeLessThan(all.indexOf(`luis-zz-${run}`));

    const first = await http().get('/api/judges?page=1&limit=1');
    const second = await http().get('/api/judges?page=2&limit=1');
    expect((first.body as Page<PublicJudge>).data).toHaveLength(1);
    expect((second.body as Page<PublicJudge>).data[0].slug).not.toBe(
      (first.body as Page<PublicJudge>).data[0].slug,
    );
  });

  it('5. asks a judge with a taken name to add a second name or last name', async () => {
    expect((await saveProfile('twin', 'ANA', `perez ${run}`)).status).toBe(200);
    const taken = await saveJudge('twin');
    expect(taken.status).toBe(409);
    expect((taken.body as ErrorBody).error).toBe('JudgeNameTakenException');

    await saveProfile('twin', 'Ana', `Pérez ${run} Gómez`);
    expect((await saveJudge('twin')).status).toBe(200);

    // Renaming back is refused and leaves the profile as it was.
    const renamed = await saveProfile('twin', 'Ana', `Pérez ${run}`);
    expect(renamed.status).toBe(409);
    const stored = await http().get('/api/profiles/me').set(bearer('twin'));
    expect((stored.body as { lastName: string }).lastName).toBe(
      `Pérez ${run} Gómez`,
    );
  });

  it('6. moves the address with the name', async () => {
    await saveProfile('ana', 'Ana María', `Pérez ${run}`);

    expect((await publicPage(slug)).status).toBe(404);
    expect((await publicPage(`ana-maria-perez-${run}`)).status).toBe(200);

    await saveProfile('ana', 'Ana', `Pérez ${run}`);
    expect((await publicPage(slug)).status).toBe(200);
  });

  it('7. lets an admin hide a judge, who cannot lift the block', async () => {
    expect((await setHidden(true)).status).toBe(204);
    expect((await publicPage(slug)).status).toBe(404);
    expect(await listed()).not.toContain(slug);

    const again = await saveJudge('ana');
    expect((again.body as { hiddenByAdmin: boolean }).hiddenByAdmin).toBe(true);
    expect((await publicPage(slug)).status).toBe(404);

    const audit = await dataSource.query<{ changed_fields: string[] }[]>(
      'SELECT changed_fields FROM profile_audit WHERE target_account_id = $1',
      [ids.ana],
    );
    expect(audit).toEqual([{ changed_fields: ['hiddenByAdmin'] }]);

    const table = await http()
      .get('/api/profiles/judges?limit=100')
      .set(bearer('admin'));
    expect(table.status).toBe(200);
    expect((table.body as Page<{ accountId: string }>).data).toContainEqual({
      accountId: ids.ana,
      email: emails.ana,
      status: 'ACTIVE',
      firstName: 'Ana',
      lastName: `Pérez ${run}`,
      hasJudgeData: true,
      showInPublicDirectory: true,
      hiddenByAdmin: true,
    });

    expect((await setHidden(false)).status).toBe(204);
    expect((await publicPage(slug)).status).toBe(200);
  });

  it('8. drops a deactivated judge and brings them back on reactivation', async () => {
    const path = (action: string) => `/api/accounts/${action}/${ids.ana}`;

    await http().post(path('deactivate')).set(bearer('admin')).expect(204);
    expect((await publicPage(slug)).status).toBe(404);
    expect(await listed()).not.toContain(slug);

    await http().post(path('activate')).set(bearer('admin')).expect(204);
    expect((await publicPage(slug)).status).toBe(200);
  });
});
