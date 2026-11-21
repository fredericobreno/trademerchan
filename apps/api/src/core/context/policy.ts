import { SetMetadata } from '@nestjs/common';
import type { Role } from 'shared';

export type AuthPolicy =
  /** No session needed (login, refresh, public branding). */
  | { type: 'public' }
  /** SUPER_ADMIN on the `admin.` portal. */
  | { type: 'platform' }
  /** Any session: tenant user or SUPER_ADMIN on the portal. */
  | { type: 'session' }
  /** Any tenant session, with or without a selected branch. */
  | { type: 'user' }
  /** Company context (no branch selected), ADMIN and above. */
  | { type: 'company' }
  /** Selected branch, with at least this role (inherited). */
  | { type: 'branch'; min: Role };

export const AUTH_POLICY = 'authPolicy';

const policy = (value: AuthPolicy) => SetMetadata(AUTH_POLICY, value);

export const Public = () => policy({ type: 'public' });
export const PlatformOnly = () => policy({ type: 'platform' });
export const AnySession = () => policy({ type: 'session' });
export const Authenticated = () => policy({ type: 'user' });
export const CompanyAdmin = () => policy({ type: 'company' });
export const MinRole = (min: Role) => policy({ type: 'branch', min });

/** Resolvers without a decorator require a tenant session. */
export const DEFAULT_POLICY: AuthPolicy = { type: 'user' };
