const dateTime = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

export const formatDate = (iso: string) => date.format(new Date(iso));

export const formatNumber = (n: number) => n.toLocaleString('pt-BR');

export const formatSigned = (n: number) =>
  n > 0 ? `+${formatNumber(n)}` : formatNumber(n);

const digits = (s: string) => s.replace(/\D/g, '');

export const formatCnpj = (value: string) =>
  digits(value).replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    '$1.$2.$3/$4-$5',
  );

export const formatCpf = (value: string) =>
  digits(value).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');

export const formatCep = (value: string) =>
  digits(value).replace(/^(\d{5})(\d{3})$/, '$1-$2');

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
