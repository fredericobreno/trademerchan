/**
 * Writes the static import template served by the web app.
 * Usage: pnpm --filter api import-template
 */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildTemplate } from '../features/imports/template.js';

const folder = new URL('../../../web/public/templates/', import.meta.url);
await mkdir(folder, { recursive: true });
const target = fileURLToPath(new URL('importacao.xlsx', folder));
await buildTemplate().xlsx.writeFile(target);
console.log(`Template written to ${target}`);
