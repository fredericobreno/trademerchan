import {
  isStrongPassword,
  isValidCep,
  isValidCnpj,
  isValidCpf,
  isValidSubdomain,
} from './validators.js';

describe('isValidCnpj', () => {
  it.each(['11.222.333/0001-81', '11222333000181', '45.723.174/0001-10'])(
    'accepts %s',
    (value) => expect(isValidCnpj(value)).toBe(true),
  );

  it.each([
    '11.222.333/0001-80',
    '00000000000000',
    '11111111111111',
    '1122233300018',
    '',
  ])('rejects %s', (value) => expect(isValidCnpj(value)).toBe(false));
});

describe('isValidCpf', () => {
  it.each(['529.982.247-25', '52998224725', '111.444.777-35'])(
    'accepts %s',
    (value) => expect(isValidCpf(value)).toBe(true),
  );

  it.each(['529.982.247-24', '00000000000', '99999999999', '5299822472'])(
    'rejects %s',
    (value) => expect(isValidCpf(value)).toBe(false),
  );
});

describe('isValidSubdomain', () => {
  it.each(['abc', 'aurora', 'boa-safra', 'a1b', 'a'.repeat(63)])(
    'accepts %s',
    (value) => expect(isValidSubdomain(value)).toBe(true),
  );

  it.each([
    'ab',
    'a'.repeat(64),
    '-abc',
    'abc-',
    'Aurora',
    'boa_safra',
    'admin',
    'www',
    'api',
  ])('rejects %s', (value) => expect(isValidSubdomain(value)).toBe(false));
});

describe('isStrongPassword', () => {
  it('accepts a password with upper, lower, digit and 8 chars', () => {
    expect(isStrongPassword('Senha123')).toBe(true);
  });

  it.each(['Senha12', 'senha123', 'SENHA123', 'SenhaSenha'])(
    'rejects %s',
    (value) => expect(isStrongPassword(value)).toBe(false),
  );
});

describe('isValidCep', () => {
  it.each(['60000-000', '60000000'])('accepts %s', (value) =>
    expect(isValidCep(value)).toBe(true),
  );
  it.each(['6000-000', '60000-0000', 'abcde-fgh'])('rejects %s', (value) =>
    expect(isValidCep(value)).toBe(false),
  );
});
