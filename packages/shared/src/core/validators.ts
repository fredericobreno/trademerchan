export const onlyDigits = (value: string) => value.replace(/\D/g, '');

const checkDigit = (base: string, weights: number[]) => {
  const sum = weights.reduce((acc, w, i) => acc + Number(base[i]) * w, 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
};

export const isValidCnpj = (value: string) => {
  const d = onlyDigits(value);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, ...w1];
  return (
    checkDigit(d, w1) === Number(d[12]) && checkDigit(d, w2) === Number(d[13])
  );
};

export const isValidCpf = (value: string) => {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const w1 = [10, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [11, ...w1];
  return (
    checkDigit(d, w1) === Number(d[9]) && checkDigit(d, w2) === Number(d[10])
  );
};

export const SUBDOMAIN_PATTERN = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

export const RESERVED_SUBDOMAINS: readonly string[] = ['admin', 'www', 'api'];

export const isValidSubdomain = (value: string) =>
  SUBDOMAIN_PATTERN.test(value) && !RESERVED_SUBDOMAINS.includes(value);

export const PASSWORD_RULES = [
  { label: 'Pelo menos 8 caracteres', test: (p: string) => p.length >= 8 },
  { label: 'Uma letra maiúscula', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'Uma letra minúscula', test: (p: string) => /[a-z]/.test(p) },
  { label: 'Um número', test: (p: string) => /\d/.test(p) },
] as const;

export const isStrongPassword = (password: string) =>
  PASSWORD_RULES.every((rule) => rule.test(password));

export const CEP_PATTERN = /^\d{5}-?\d{3}$/;

export const isValidCep = (value: string) => CEP_PATTERN.test(value);

export const UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;
