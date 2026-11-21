import { z } from 'zod';
import { zEmail, zPassword } from '../core/zod.js';

export const requestPasswordResetSchema = z.object({ email: zEmail() });

export const setPasswordSchema = z.object({
  token: z.string().min(1),
  password: zPassword(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual.'),
  newPassword: zPassword(),
});
