import { fileURLToPath } from 'node:url';

/** Folder that holds the SDL files (`<feature>/<feature>.graphql`). */
export const schemaDir = fileURLToPath(new URL('../src', import.meta.url));
