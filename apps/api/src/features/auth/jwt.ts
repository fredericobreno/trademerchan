import { jwtVerify, SignJWT } from 'jose';
import type { Role } from 'shared';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

export type AccessClaims = {
  sub: string;
  kind: 'user' | 'platform';
  tenantId: string | null;
  branchId: string | null;
  /** For the UI only: authorization reads the current role from the DB. */
  role: Role | null;
};

export const signAccessToken = async (
  secret: Uint8Array,
  claims: AccessClaims,
  ttlSeconds = ACCESS_TOKEN_TTL_SECONDS,
) =>
  new SignJWT({
    kind: claims.kind,
    tenantId: claims.tenantId,
    branchId: claims.branchId,
    role: claims.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(secret);

export const verifyAccessToken = async (
  secret: Uint8Array,
  token: string,
): Promise<AccessClaims | null> => {
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
    });
    if (typeof payload.sub !== 'string') return null;
    return {
      sub: payload.sub,
      kind: payload.kind === 'platform' ? 'platform' : 'user',
      tenantId: (payload.tenantId as string | null) ?? null,
      branchId: (payload.branchId as string | null) ?? null,
      role: (payload.role as Role | null) ?? null,
    };
  } catch {
    return null;
  }
};
