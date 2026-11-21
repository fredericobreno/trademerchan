/**
 * Creates the single SUPER_ADMIN. Refuses when one already exists.
 *
 * Usage: pnpm --filter api create-super-admin -- --name "Equipe" --email a@b.c
 * The password is read from SUPER_ADMIN_PASSWORD or asked on the terminal.
 */
import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { isStrongPassword } from 'shared';
import { hashPassword } from '../features/auth/crypto.js';
import { PrismaClient } from '../generated/prisma/client.js';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const main = async () => {
  const name = arg('name');
  const email = arg('email')?.trim().toLowerCase();
  if (!name || !email) throw new Error('Use --name and --email');

  let password = process.env.SUPER_ADMIN_PASSWORD;
  if (!password) {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    password = await rl.question('Senha: ');
    rl.close();
  }
  if (!isStrongPassword(password)) {
    throw new Error(
      'Senha fraca: 8+ caracteres, maiúscula, minúscula e número.',
    );
  }

  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error('MIGRATION_DATABASE_URL is missing');
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  try {
    if ((await db.platformUser.count()) > 0) {
      throw new Error('Já existe um SUPER_ADMIN.');
    }
    await db.platformUser.create({
      data: { name, email, passwordHash: await hashPassword(password) },
    });
    console.log(`SUPER_ADMIN ${email} criado.`);
  } finally {
    await db.$disconnect();
  }
};

await main();
