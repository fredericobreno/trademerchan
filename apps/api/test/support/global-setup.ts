import { execSync } from 'node:child_process';
import './env.js';

/** Applies the migrations to the test database once per run. */
export default () => {
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: process.env,
  });
};
