import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

/** argon2id with the library defaults (memory 19 MiB, 2 iterations). */
export const hashPassword = (password: string) => hash(password);

export const verifyPassword = async (
  passwordHash: string,
  password: string,
) => {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
};

/** Hash used only to spend the same time when the account does not exist. */
let dummyHash: string | undefined;
export const spendVerifyTime = async (password: string) => {
  dummyHash ??= await hashPassword('dummy-password-for-timing');
  await verifyPassword(dummyHash, password);
};

/** Opaque random token (refresh tokens, links) and its stored hash. */
export const newOpaqueToken = () => {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashToken(token) };
};

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
