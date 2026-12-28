import { InvalidJudgeNameException } from './exceptions/invalid-judge-name.exception';
import { isJudgeSlug, judgeSlug } from './judge-slug';

describe('judgeSlug', () => {
  it.each([
    ['Ana', 'Pérez', 'ana-perez'],
    ['ANA', 'perez', 'ana-perez'],
    ['  Ana  María ', 'Peña  Gómez', 'ana-maria-pena-gomez'],
    ["D'Angelo", 'De la Cruz', 'd-angelo-de-la-cruz'],
  ])('turns %s %s into %s', (first, last, expected) => {
    expect(judgeSlug(first, last)).toBe(expected);
  });

  it('refuses a name with no letter or digit left', () => {
    expect(() => judgeSlug('...', '—')).toThrow(InvalidJudgeNameException);
  });

  it.each([
    ['ana-perez', true],
    ['Ana-Perez', false],
    ['ana--perez', false],
    ['ana\u0000', false],
    ['a'.repeat(221), false],
  ])('recognises whether %j could be an address', (value, expected) => {
    expect(isJudgeSlug(value)).toBe(expected);
  });
});
