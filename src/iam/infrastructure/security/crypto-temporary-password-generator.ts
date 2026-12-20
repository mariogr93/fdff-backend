import { Injectable } from '@nestjs/common';
import { randomInt } from 'crypto';
import { ITemporaryPasswordGeneratorPort } from '../../application/ports/temporary-password-generator.port';
import { TEMPORARY_PASSWORD_WORDS } from './temporary-password-words';

const PREFIX = 'Fdff$';
const DIGITS = 4;

/**
 * Easy to read aloud and type: "Fdff$" + a random word + 4 random digits, for
 * example Fdff$Tigre4827 (decided 2026-12-19). About 2 million combinations;
 * with the login lockout (5 tries per 15 minutes) guessing takes years. The
 * word and digits come from crypto.randomInt, never from the person's name or
 * email. Meets the signup strength rule: upper, lower, digit, symbol, 8–20.
 */
@Injectable()
export class CryptoTemporaryPasswordGenerator implements ITemporaryPasswordGeneratorPort {
  generate(): string {
    const word =
      TEMPORARY_PASSWORD_WORDS[randomInt(TEMPORARY_PASSWORD_WORDS.length)];
    const digits = String(randomInt(10 ** DIGITS)).padStart(DIGITS, '0');
    return `${PREFIX}${word}${digits}`;
  }
}
