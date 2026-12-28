import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../configure-app';
import { GetPublicJudgeUseCase } from '../application/use-cases/get-public-judge.use-case';
import { ListPublicJudgesUseCase } from '../application/use-cases/list-public-judges.use-case';
import { JudgesController } from './judges.controller';

/** The public routes, with no guard at all, through the real HTTP pipeline. */
describe('JudgesController', () => {
  let app: INestApplication<App>;
  const list = jest.fn(() =>
    Promise.resolve({ data: [], total: 0, page: 1, limit: 20 }),
  );
  const get = jest.fn(() => Promise.resolve({ slug: 'ana-perez' }));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [JudgesController],
      providers: [
        { provide: ListPublicJudgesUseCase, useValue: { execute: list } },
        { provide: GetPublicJudgeUseCase, useValue: { execute: get } },
      ],
    }).compile();
    app = configureApp(
      moduleRef.createNestApplication(),
    ) as INestApplication<App>;
    await app.init();
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it('lists without a token, 20 per page by default', async () => {
    await http().get('/api/judges').expect(200);

    expect(list).toHaveBeenLastCalledWith({ page: 1, limit: 20 });
  });

  it('passes page and limit on', async () => {
    await http().get('/api/judges?page=3&limit=100').expect(200);

    expect(list).toHaveBeenLastCalledWith({ page: 3, limit: 100 });
  });

  it.each(['limit=101', 'limit=0', 'page=0', 'page=1001', 'page=x', 'a=1'])(
    'rejects %s',
    async (query) => {
      await http().get(`/api/judges?${query}`).expect(400);
    },
  );

  it('reads one judge by slug', async () => {
    await http().get('/api/judges/ana-perez').expect(200);

    expect(get).toHaveBeenLastCalledWith({ slug: 'ana-perez' });
  });
});
