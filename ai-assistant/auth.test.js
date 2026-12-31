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

test('rejects an absent bearer token', async () => {
  await assert.rejects(
    verifyAccessToken('', { jwksUrl: 'https://example.com/jwks', issuer: 'https://example.com', audience: 'https://example.com' }),
    error => error.status === 401 && error.message === 'MISSING_BEARER_TOKEN'
  );
});

test('reports remote JWKS network failures as an authentication dependency outage', async () => {
  const server = http.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  const jwksUrl = 'http://127.0.0.1:' + address.port + '/jwks';
  await new Promise(resolve => server.close(resolve));

  await assert.rejects(
    verifyAccessToken('eyJhbGciOiJFZERTQSIsImtpZCI6Im5ldHdvcmsta2V5In0.eyJzdWIiOiJ1c2VyLTEyMyJ9.AA', {
      jwksUrl,
      issuer: 'https://auth-network.example.test',
      audience: 'https://auth-network.example.test'
    }),
    error => error.status === 503 && error.message === 'AUTH_PROVIDER_UNAVAILABLE'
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
      .setAudience(issuer)
      .setIssuedAt()
      .setExpirationTime('2m')
      .sign(privateKey);

    const identity = await verifyAccessToken(token, { jwksUrl, issuer, audience: issuer });
    assert.equal(identity.userId, 'user-123');
  } finally {
    server.close();
    await once(server, 'close');
  }
});

test('rejects tokens signed by an unknown key', async () => {
  const { generateKeyPair, exportJWK, SignJWT } = await import('jose');
  const [{ privateKey }, { publicKey }] = await Promise.all([
    generateKeyPair('EdDSA'),
    generateKeyPair('EdDSA')
  ]);
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'known-key';
  jwk.alg = 'EdDSA';
  jwk.use = 'sig';
  const issuer = 'https://auth-unknown.example.test';
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();

  try {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'EdDSA', kid: 'unknown-key' })
      .setSubject('user-123')
      .setIssuer(issuer)
      .setIssuedAt()
      .setExpirationTime('2m')
      .sign(privateKey);

    await assert.rejects(
      verifyAccessToken(token, { jwksUrl: 'http://127.0.0.1:' + address.port + '/jwks', issuer, audience: issuer }),
      error => error.status === 401
    );
  } finally {
    server.close();
    await once(server, 'close');
  }
});

test('rejects a correctly signed token with the wrong audience', async () => {
  const { generateKeyPair, exportJWK, SignJWT } = await import('jose');
  const { privateKey, publicKey } = await generateKeyPair('EdDSA');
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'audience-key';
  jwk.alg = 'EdDSA';
  jwk.use = 'sig';

  const issuer = 'https://auth-audience.example.test';
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' });
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();

  try {
    const token = await new SignJWT({ email: 'test@example.test' })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'audience-key' })
      .setSubject('user-123')
      .setIssuer(issuer)
      .setAudience('https://wrong-audience.example.test')
      .setIssuedAt()
      .setExpirationTime('2m')
      .sign(privateKey);

    await assert.rejects(
      verifyAccessToken(token, {
        jwksUrl: 'http://127.0.0.1:' + address.port + '/jwks',
        issuer,
        audience: issuer
      }),
      error => error.status === 401 && error.message === 'INVALID_ACCESS_TOKEN'
    );
  } finally {
    server.close();
    await once(server, 'close');
  }
});
