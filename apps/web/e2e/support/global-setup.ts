import { execSync } from 'node:child_process';

/** Migrates, empties and seeds the test database before the run. */
export default () => {
  execSync('pnpm --filter api db:test:prepare', { stdio: 'inherit' });
};
