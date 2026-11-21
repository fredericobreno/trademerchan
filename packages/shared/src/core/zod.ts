import { z } from 'zod';
import {
  isStrongPassword,
  isValidCep,
  isValidCnpj,
  isValidCpf,
  isValidSubdomain,
  onlyDigits,
} from './validators.js';

z.config(z.locales.pt());

export const zCnpj = () =>
  z
    .string()
    .refine(isValidCnpj, 'CNPJ inválido.')
    .transform((v) => onlyDigits(v));

export const zCpf = () =>
  z
    .string()
    .refine(isValidCpf, 'CPF inválido.')
    .transform((v) => onlyDigits(v));

export const zCep = () =>
  z
    .string()
    .refine(isValidCep, 'CEP inválido.')
    .transform((v) => onlyDigits(v));

export const zPassword = () =>
  z
    .string()
    .refine(
      isStrongPassword,
      'A senha precisa ter 8 caracteres, com maiúscula, minúscula e número.',
    );

export const zSubdomain = () =>
  z
    .string()
    .refine(
      isValidSubdomain,
      'Subdomínio inválido: use letras minúsculas, números e hífen (3 a 63 caracteres).',
    );

export const zEmail = () =>
  z.email('E-mail inválido.').transform((v) => v.trim().toLowerCase());

export const zName = () =>
  z.string().trim().min(1, 'Campo obrigatório.').max(200);

export const zCode = () =>
  z
    .number()
    .int('Código inválido.')
    .positive('O código precisa ser maior que 0.');

export const zPositiveQty = () =>
  z
    .number()
    .int('Use números inteiros.')
    .positive('A quantidade precisa ser maior que 0.');
