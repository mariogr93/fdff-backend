import { Gender } from './enums/gender.enum';
import { InvalidBirthdateException } from './exceptions/invalid-birthdate.exception';
import { InvalidCedulaException } from './exceptions/invalid-cedula.exception';
import { InvalidGenderException } from './exceptions/invalid-gender.exception';
import { InvalidPhoneException } from './exceptions/invalid-phone.exception';
import { InvalidProfileNameException } from './exceptions/invalid-profile-name.exception';
import { Profile, type ProfileInput } from './profile.model';

const TODAY = new Date('2026-12-16T15:00:00Z');

const input = (overrides: Partial<ProfileInput> = {}): ProfileInput => ({
  accountId: 'account-1',
  cedula: '001-1234567-8',
  firstName: '  Ana ',
  lastName: ' Pérez',
  gender: Gender.FEMALE,
  birthdate: '1995-04-30',
  ...overrides,
});

describe('Profile', () => {
  describe('create', () => {
    it('normalizes the cédula and trims the names', () => {
      const profile = Profile.create(input(), TODAY);

      expect(profile.cedula.value).toBe('00112345678');
      expect(profile.firstName).toBe('Ana');
      expect(profile.lastName).toBe('Pérez');
      expect(profile.gender).toBe(Gender.FEMALE);
      expect(profile.birthdate).toBe('1995-04-30');
      expect(profile.phone).toBeNull();
    });

    it('refuses a gender outside MALE and FEMALE', () => {
      expect(() =>
        Profile.create(input({ gender: 'OTHER' as Gender }), TODAY),
      ).toThrow(InvalidGenderException);
    });

    it('refuses an invalid cédula', () => {
      expect(() => Profile.create(input({ cedula: '123' }), TODAY)).toThrow(
        InvalidCedulaException,
      );
    });

    it.each([
      ['an empty first name', { firstName: '' }],
      ['a blank first name', { firstName: '   ' }],
      ['a blank last name', { lastName: ' ' }],
      ['a name over 100 characters', { lastName: 'x'.repeat(101) }],
    ])('refuses %s', (_label, overrides) => {
      expect(() => Profile.create(input(overrides), TODAY)).toThrow(
        InvalidProfileNameException,
      );
    });

    it('accepts a name of exactly 100 characters', () => {
      expect(
        Profile.create(input({ firstName: 'x'.repeat(100) }), TODAY).firstName,
      ).toHaveLength(100);
    });

    it.each([
      ['not a date', 'yesterday'],
      ['a date with a time', '1995-04-30T00:00:00Z'],
      ['a day that does not exist', '2001-02-29'],
      ['month 13', '1995-13-01'],
      ['a date before 1900', '1899-12-31'],
      ['today', '2026-12-16'],
      ['a future date', '2027-01-01'],
    ])('refuses %s as birthdate', (_label, birthdate) => {
      expect(() => Profile.create(input({ birthdate }), TODAY)).toThrow(
        InvalidBirthdateException,
      );
    });

    it.each([
      ['the earliest allowed date', '1900-01-01'],
      ['yesterday', '2026-12-15'],
      ['a leap day', '2000-02-29'],
    ])('accepts %s as birthdate', (_label, birthdate) => {
      expect(Profile.create(input({ birthdate }), TODAY).birthdate).toBe(
        birthdate,
      );
    });

    it('trims the phone and stores a blank one as null', () => {
      expect(
        Profile.create(input({ phone: ' +1 (809) 555-0100 ' }), TODAY).phone,
      ).toBe('+1 (809) 555-0100');
      expect(Profile.create(input({ phone: '  ' }), TODAY).phone).toBeNull();
      expect(Profile.create(input({ phone: null }), TODAY).phone).toBeNull();
    });

    it.each([['1234567'], ['8'.repeat(20)]])(
      'accepts %p as phone (the limits)',
      (phone) => {
        expect(Profile.create(input({ phone }), TODAY).phone).toBe(phone);
      },
    );

    it.each([['123456'], ['809-555-0100 ext'], ['8'.repeat(21)]])(
      'refuses %p as phone',
      (phone) => {
        expect(() => Profile.create(input({ phone }), TODAY)).toThrow(
          InvalidPhoneException,
        );
      },
    );
  });

  describe('ageOn', () => {
    const born = (birthdate: string) =>
      Profile.create(input({ birthdate }), TODAY);

    it.each([
      ['the day before the birthday', '1995-12-17', 30],
      ['on the birthday', '1995-12-16', 31],
      ['the day after the birthday', '1995-12-15', 31],
      ['a birthday in an earlier month', '1995-04-30', 31],
      ['a birthday in a later month', '1995-01-01', 31],
      ['a baby born yesterday', '2026-12-15', 0],
    ])('counts %s', (_label, birthdate, age) => {
      expect(born(birthdate).ageOn(TODAY)).toBe(age);
    });

    it('turns a 29 February birthday a year older on 1 March in a non-leap year', () => {
      const leap = born('2000-02-29');

      expect(leap.ageOn(new Date('2027-02-28T12:00:00Z'))).toBe(26);
      expect(leap.ageOn(new Date('2027-03-01T12:00:00Z'))).toBe(27);
    });
  });

  describe('changedFields', () => {
    it('lists every field with a value when there is no previous profile', () => {
      expect(Profile.create(input(), TODAY).changedFields(null)).toEqual([
        'cedula',
        'firstName',
        'lastName',
        'gender',
        'birthdate',
      ]);
    });

    it('lists only the fields that differ', () => {
      const before = Profile.create(input(), TODAY);
      const after = Profile.create(
        input({ firstName: 'Ana María', phone: '8095550100' }),
        TODAY,
      );

      expect(after.changedFields(before)).toEqual(['firstName', 'phone']);
    });

    it('lists the phone when it is cleared', () => {
      const before = Profile.create(input({ phone: '8095550100' }), TODAY);
      const after = Profile.create(input({ phone: null }), TODAY);

      expect(after.changedFields(before)).toEqual(['phone']);
    });

    it('sees no change when only formatting differs', () => {
      const before = Profile.create(input(), TODAY);
      const after = Profile.create(
        input({ cedula: '00112345678', firstName: 'Ana' }),
        TODAY,
      );

      expect(after.changedFields(before)).toEqual([]);
    });
  });
});
