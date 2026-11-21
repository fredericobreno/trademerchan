/**
 * Prints a VAPID key pair for Web Push. Put them in apps/api/.env.
 * Usage: pnpm --filter api vapid-keys
 */
import { generateVAPIDKeys } from 'web-push';

const keys = generateVAPIDKeys();
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
