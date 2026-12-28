import { InvalidJudgeNameException } from './exceptions/invalid-judge-name.exception';

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SLUG_MAX = 220;

/**
 * The address of a judge's public page: `Ana`, `Pérez Gómez` become
 * `ana-perez-gomez`. It is unique between judges, so two judges whose names
 * differ only in case, accents or spacing count as having the same name.
 */
export function judgeSlug(firstName: string, lastName: string): string {
  const slug = `${firstName} ${lastName}`
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) throw new InvalidJudgeNameException();
  return slug;
}

/** Whether a string could be an address at all, before asking the database. */
export function isJudgeSlug(value: string): boolean {
  return value.length <= SLUG_MAX && SLUG_PATTERN.test(value);
}
