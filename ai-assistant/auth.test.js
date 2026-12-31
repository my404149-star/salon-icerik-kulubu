'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { verifyAccessToken } = require('./auth');

test('returns 503 when Neon Auth is not configured', async () => {
  await assert.rejects(
    verifyAccessToken('token', {}),
    error => error.status === 503 && error.message === 'AUTH_NOT_CONFIGURED'
  );
});

test('rejects missing bearer token', async () => {
  await assert.rejects(
    verifyAccessToken('', { jwksUrl: 'https://example.com/jwks', issuer: 'https://example.com' }),
    error => error.status === 401 && error.message === 'MISSING_BEARER_TOKEN'
  );
});

test('verifies signed JWT and returns its user id', async () => {
  const { generateKeyPair, exportJWK, SignJWT } = await import('jose');
  const { privateKey, publicKey } = await generateKeyPair('EdDSA');
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'test-key';
  jwk.alg = 'EdDSA';
  jwk.use = 'sig';

  const issuer = 'https://auth.example.test';
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' });
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  const jwksUrl = 'http://127.0.0.1:' + address.port + '/jwks';

  try {
    const token = await new SignJWT({ email: 'test@example.test' })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
      .setSubject('user-123')
      .setIssuer(issuer)
      .setIssuedAt()
      .setExpirationTime('2m')
      .sign(privateKey);

    const identity = await verifyAccessToken(token, { jwksUrl, issuer });
    assert.equal(identity.userId, 'user-123');
  } finally {
    server.close();
    await once(server, 'close');
  }
});

test('rejects tokens signed by an unknown key', async () => {
  const issuer = 'https://auth-unknown.example.test';
  await assert.rejects(
    verifyAccessToken('eyJhbGciOiJFZERTQSIsImtpZCI6Im5vbmUifQ.eyJzdWIiOiJ1MSIsImlzcyI6Imh0dHBzOi8vYXV0aC11bmtub3duLmV4YW1wbGUudGVzdCJ9.invalid', {
      jwksUrl: 'https://example.com/.well-known/jwks.json',
      issuer
    }),
    error => error.status === 401
  );
});
