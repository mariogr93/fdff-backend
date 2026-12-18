import { Cedula } from './cedula';
import { InvalidCedulaException } from './exceptions/invalid-cedula.exception';

describe('Cedula', () => {
  it.each([
    ['00112345678', '00112345678'],
    ['001-1234567-8', '00112345678'],
    [' 001 1234567 8 ', '00112345678'],
    ['001-1234567 8', '00112345678'],
  ])('reads %p as %p', (raw, value) => {
    expect(Cedula.parse(raw).value).toBe(value);
  });

  it.each([
    ['', 'empty'],
    ['0011234567', '10 digits'],
    ['001123456789', '12 digits'],
    ['001.1234567.8', 'dots'],
    ['0011234567a', 'a letter'],
    ['００１１２３４５６７８', 'full-width digits'],
  ])('refuses %p (%s)', (raw) => {
    expect(() => Cedula.parse(raw)).toThrow(InvalidCedulaException);
  });

  it('compares by value', () => {
    expect(
      Cedula.parse('001-1234567-8').equals(Cedula.restore('00112345678')),
    ).toBe(true);
    expect(
      Cedula.parse('00112345678').equals(Cedula.parse('00112345679')),
    ).toBe(false);
  });
});
