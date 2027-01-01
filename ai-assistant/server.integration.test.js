'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');

const allowedOrigin = 'https://salon-test.example';
let child;
let baseUrl;
let output = '';

async function reservePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  return port;
}

async function waitForServer(url) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error('Server exited before becoming ready: ' + output);
    }
    try {
      const response = await fetch(url + '/health');
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Server did not become ready: ' + output);
}

test.before(async () => {
  const port = await reservePort();
  baseUrl = 'http://127.0.0.1:' + port;
  child = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    cwd: __dirname,
    env: {
      ...process.env,
      PORT: String(port),
      ALLOWED_ORIGIN: allowedOrigin,
      NEON_AUTH_BASE_URL: '',
      NEON_AUTH_JWKS_URL: '',
      DATABASE_URL: '',
      MODEL_BASE_URL: '',
      MODEL_NAME: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { output += chunk; });
  await waitForServer(baseUrl);
});

test.after(() => {
  if (child && child.exitCode === null) child.kill('SIGTERM');
});

test('health route works with query parameters and reports unconfigured model', async () => {
  const response = await fetch(baseUrl + '/health?probe=1', {
    headers: { Origin: allowedOrigin }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), allowedOrigin);
  assert.deepEqual(await response.json(), {
    ok: true,
    configured: false,
    mode: 'unconfigured'
  });
});

test('account route with query parameters reaches auth and safely reports unconfigured auth', async () => {
  const response = await fetch(baseUrl + '/api/account?view=summary', {
    headers: { Origin: allowedOrigin }
  });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /Giriş sistemi/);
});

test('live status route reaches authentication without creating a billable session', async () => {
  const response = await fetch(baseUrl + '/api/live/status', { headers: { Origin: allowedOrigin } });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /Giriş sistemi/);
});

test('live session route reaches authentication before any billable OpenAI request', async () => {
  const response = await fetch(baseUrl + '/api/live/session', {
    method: 'POST',
    headers: { Origin: allowedOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sdp: 'v=0' })
  });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /Giriş sistemi/);
});

test('assistant route with query parameters reaches auth before model processing', async () => {
  const response = await fetch(baseUrl + '/api/assistant?source=web', {
    method: 'POST',
    headers: {
      Origin: allowedOrigin,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ sector: 'Kuaför', message: 'Bir kampanya öner.' })
  });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /Giriş sistemi/);
});

test('rejects disallowed browser origins', async () => {
  const response = await fetch(baseUrl + '/health', {
    headers: { Origin: 'https://attacker.example' }
  });
  assert.equal(response.status, 403);
});

test('allows CORS preflight from the configured origin', async () => {
  const response = await fetch(baseUrl + '/api/account', {
    method: 'OPTIONS',
    headers: {
      Origin: allowedOrigin,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization'
    }
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), allowedOrigin);
});


test('configured auth rejects requests without a bearer token before contacting JWKS', async () => {
  const port = await reservePort();
  const url = 'http://127.0.0.1:' + port;
  const authServer = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    cwd: __dirname,
    env: {
      ...process.env,
      PORT: String(port),
      ALLOWED_ORIGIN: allowedOrigin,
      NEON_AUTH_BASE_URL: 'https://auth.example.test/salon_ai/auth',
      NEON_AUTH_JWKS_URL: 'https://auth.example.test/salon_ai/auth/.well-known/jwks.json',
      DATABASE_URL: '',
      MODEL_BASE_URL: '',
      MODEL_NAME: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let authOutput = '';
  authServer.stdout.setEncoding('utf8');
  authServer.stderr.setEncoding('utf8');
  authServer.stdout.on('data', chunk => { authOutput += chunk; });
  authServer.stderr.on('data', chunk => { authOutput += chunk; });

  try {
    const deadline = Date.now() + 10_000;
    let ready = false;
    while (Date.now() < deadline) {
      if (authServer.exitCode !== null) {
        throw new Error('Configured-auth server exited: ' + authOutput);
      }
      try {
        const health = await fetch(url + '/health');
        if (health.ok) { ready = true; break; }
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(ready, true, 'Configured-auth server should start');

    const response = await fetch(url + '/api/account', {
      headers: { Origin: allowedOrigin }
    });
    assert.equal(response.status, 401);
    assert.match((await response.json()).error, /Oturum geçersiz/);
  } finally {
    if (authServer.exitCode === null) {
      authServer.kill('SIGTERM');
      await new Promise(resolve => authServer.once('exit', resolve));
    }
  }
});

test('returns 404 for an unknown API path', async () => {
  const response = await fetch(baseUrl + '/api/unknown', {
    headers: { Origin: allowedOrigin }
  });
  assert.equal(response.status, 404);
});
