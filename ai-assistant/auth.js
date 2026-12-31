'use strict';

const jwksResolvers = new Map();

async function verifyAccessToken(token, { jwksUrl, issuer, audience } = {}) {
  if (!jwksUrl || !issuer || !audience) {
    const error = new Error('AUTH_NOT_CONFIGURED');
    error.status = 503;
    throw error;
  }
  if (typeof token !== 'string' || !token.trim()) {
    const error = new Error('MISSING_BEARER_TOKEN');
    error.status = 401;
    throw error;
  }

  const { createRemoteJWKSet, jwtVerify } = await import('jose');
  let jwks = jwksResolvers.get(jwksUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUrl), { timeoutDuration: 5000 });
    jwksResolvers.set(jwksUrl, jwks);
  }

  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience,
      algorithms: ['EdDSA']
    });
    if (typeof payload.sub !== 'string' || !payload.sub) {
      const error = new Error('TOKEN_SUBJECT_MISSING');
      error.status = 401;
      throw error;
    }
    return { userId: payload.sub, claims: payload };
  } catch (cause) {
    if (cause && cause.status) throw cause;

    // A remote key-set timeout, fetch/network failure, or unusable JWKS is
    // an authentication dependency outage, not proof that the user's token
    // is invalid. Keep genuine JWT/signature/key-selection failures as 401.
    const dependencyUnavailable = cause && (
      cause.code === 'ERR_JWKS_TIMEOUT' ||
      cause.code === 'ERR_JWKS_INVALID' ||
      cause instanceof TypeError
    );
    const error = new Error(dependencyUnavailable ? 'AUTH_PROVIDER_UNAVAILABLE' : 'INVALID_ACCESS_TOKEN');
    error.status = dependencyUnavailable ? 503 : 401;
    throw error;
  }
}

module.exports = { verifyAccessToken };
