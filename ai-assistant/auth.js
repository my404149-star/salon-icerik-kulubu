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
    jwks = createRemoteJWKSet(new URL(jwksUrl));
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
    const error = new Error('INVALID_ACCESS_TOKEN');
    error.status = 401;
    throw error;
  }
}

module.exports = { verifyAccessToken };
