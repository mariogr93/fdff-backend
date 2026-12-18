import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { OpenAPIObject } from '@nestjs/swagger';
import { configureApp } from '../../configure-app';
import {
  BEARER_AUTH,
  buildOpenApiDocument,
} from '../../shared/http/setup-openapi';
import { GetProfileUseCase } from '../application/use-cases/get-profile.use-case';
import { SaveProfileUseCase } from '../application/use-cases/save-profile.use-case';
import { ProfilesController } from './profiles.controller';

/** The frontend generates its types from the spec, so it must list these routes. */
describe('OpenAPI document (profiles)', () => {
  let app: INestApplication;
  let doc: OpenAPIObject;

  beforeAll(async () => {
    const stub = { execute: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      controllers: [ProfilesController],
      providers: [
        { provide: GetProfileUseCase, useValue: stub },
        { provide: SaveProfileUseCase, useValue: stub },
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
  ] as const;

  it.each(ROUTES)('documents %s %s with the bearer token', (method, path) => {
    const operation = (
      doc.paths[path] as Record<string, { security?: object[] }> | undefined
    )?.[method];

    expect(operation?.security).toEqual([{ [BEARER_AUTH]: [] }]);
  });
});
