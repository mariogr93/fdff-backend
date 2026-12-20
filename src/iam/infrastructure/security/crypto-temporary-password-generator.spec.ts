import { PASSWORD_STRENGTH_REGEX } from '../../../shared/validators/password-strength.validator';
import { CryptoTemporaryPasswordGenerator } from './crypto-temporary-password-generator';
import { TEMPORARY_PASSWORD_WORDS } from './temporary-password-words';

describe('CryptoTemporaryPasswordGenerator', () => {
  const generator = new CryptoTemporaryPasswordGenerator();
  const samples = Array.from({ length: 500 }, () => generator.generate());

  it('follows the pattern Fdff$ + word + 4 digits', () => {
    for (const password of samples) {
      expect(password).toMatch(/^Fdff\$[A-Z][a-z]+\d{4}$/);
    }
  });

  it('uses a word from the list', () => {
    for (const password of samples) {
      const word = password.slice(5, -4);
      expect(TEMPORARY_PASSWORD_WORDS).toContain(word);
    }
  });

  it('meets the signup strength rule', () => {
    for (const password of samples) {
      expect(password).toMatch(PASSWORD_STRENGTH_REGEX);
    }
  });

  it('does not repeat itself', () => {
    // 500 draws from ~2 million: a repeat is possible but very unlikely.
    expect(new Set(samples).size).toBeGreaterThan(495);
  });

  it('varies the word', () => {
    const words = new Set(samples.map((password) => password.slice(5, -4)));
    expect(words.size).toBeGreaterThan(50);
  });
});

describe('TEMPORARY_PASSWORD_WORDS', () => {
  it('has at least 200 unique words', () => {
    expect(new Set(TEMPORARY_PASSWORD_WORDS).size).toBe(
      TEMPORARY_PASSWORD_WORDS.length,
    );
    expect(TEMPORARY_PASSWORD_WORDS.length).toBeGreaterThanOrEqual(200);
  });

  it('keeps every word capitalized, unaccented and at most 10 letters', () => {
    for (const word of TEMPORARY_PASSWORD_WORDS) {
      expect(word).toMatch(/^[A-Z][a-z]{1,9}$/);
    }
  });
});
