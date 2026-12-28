import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { OpenAPIObject } from '@nestjs/swagger';
import { configureApp } from '../../configure-app';
import {
  BEARER_AUTH,
  buildOpenApiDocument,
} from '../../shared/http/setup-openapi';
import { CreateCoachedAthleteUseCase } from '../application/use-cases/create-coached-athlete.use-case';
import { ListCoachedAthletesUseCase } from '../application/use-cases/list-coached-athletes.use-case';
import { GetCompetitorProfileUseCase } from '../application/use-cases/get-competitor-profile.use-case';
import { SaveCompetitorProfileUseCase } from '../application/use-cases/save-competitor-profile.use-case';
import { GetProfileUseCase } from '../application/use-cases/get-profile.use-case';
import { SaveProfileUseCase } from '../application/use-cases/save-profile.use-case';
import { CoachedAthletesController } from './coached-athletes.controller';
import { CompetitorProfilesController } from './competitor-profiles.controller';
import { ProfilesController } from './profiles.controller';
import { GetJudgeProfileUseCase } from '../application/use-cases/get-judge-profile.use-case';
import { GetPublicJudgeUseCase } from '../application/use-cases/get-public-judge.use-case';
import { ListJudgeAccountsUseCase } from '../application/use-cases/list-judge-accounts.use-case';
import { ListPublicJudgesUseCase } from '../application/use-cases/list-public-judges.use-case';
import { SaveJudgeProfileUseCase } from '../application/use-cases/save-judge-profile.use-case';
import { SetJudgeVisibilityUseCase } from '../application/use-cases/set-judge-visibility.use-case';
import { JudgeProfilesController } from './judge-profiles.controller';
import { JudgesController } from './judges.controller';

/** The frontend generates its types from the spec, so it must list these routes. */
describe('OpenAPI document (profiles)', () => {
  let app: INestApplication;
  let doc: OpenAPIObject;

  beforeAll(async () => {
    const stub = { execute: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      controllers: [
        ProfilesController,
        CompetitorProfilesController,
        CoachedAthletesController,
        JudgeProfilesController,
        JudgesController,
      ],
      providers: [
        { provide: GetProfileUseCase, useValue: stub },
        { provide: SaveProfileUseCase, useValue: stub },
        { provide: GetCompetitorProfileUseCase, useValue: stub },
        { provide: SaveCompetitorProfileUseCase, useValue: stub },
        { provide: CreateCoachedAthleteUseCase, useValue: stub },
        { provide: ListCoachedAthletesUseCase, useValue: stub },
        ...[
          GetJudgeProfileUseCase,
          SaveJudgeProfileUseCase,
          SetJudgeVisibilityUseCase,
          ListJudgeAccountsUseCase,
          ListPublicJudgesUseCase,
          GetPublicJudgeUseCase,
        ].map((useCase) => ({ provide: useCase, useValue: stub })),
      ],
    }).compile();

    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    doc = buildOpenApiDocument(app);
  });

  afterAll(() => app.close());

  const ROUTES = [
    ['get', '/api/profiles/me'],
    ['put', '/api/profiles/me'],
    ['get', '/api/profiles/{accountId}'],
    ['get', '/api/profiles/{accountId}/summary'],
    ['put', '/api/profiles/{accountId}'],
    ['get', '/api/profiles/me/competitor'],
    ['put', '/api/profiles/me/competitor'],
    ['get', '/api/profiles/{accountId}/competitor'],
    ['put', '/api/profiles/{accountId}/competitor'],
    ['post', '/api/coaches/me/athletes'],
    ['get', '/api/coaches/me/athletes'],
    ['get', '/api/profiles/me/judge'],
    ['put', '/api/profiles/me/judge'],
    ['get', '/api/profiles/judges'],
    ['put', '/api/profiles/{accountId}/judge/visibility'],
  ] as const;

  it.each(ROUTES)('documents %s %s with the bearer token', (method, path) => {
    const operation = (
      doc.paths[path] as Record<string, { security?: object[] }> | undefined
    )?.[method];

    expect(operation?.security).toEqual([{ [BEARER_AUTH]: [] }]);
  });

  it.each(['/api/judges', '/api/judges/{slug}'])(
    'documents %s as public',
    (path) => {
      const operation = (
        doc.paths[path] as { get?: { security?: object[] } } | undefined
      )?.get;

      expect(operation).toBeDefined();
      expect(operation?.security).toBeUndefined();
    },
  );
});
