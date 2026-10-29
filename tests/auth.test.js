import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import User from '../models/User.model.js';
import { auth, protect, adminOnly } from '../middleware/auth.middleware.js';
import errorMiddleware from '../middleware/error.middleware.js';

// Only the MongoDB query/save boundary is mocked. Express routes, Mongoose
// documents, comparePassword, generateToken, bcrypt and JWT verification are real.
describe('Login and authorization HTTP integration', { concurrency: false }, () => {
  const secret = 'disposable-auth-test-secret';
  const password = 'DisposablePassword123!';
  const passwordHash = bcrypt.hashSync(password, 4);
  const ids = { customer: '000000000000000000000001', admin: '000000000000000000000002' };
  const saved = new Map();
  const previousEnv = { JWT_SECRET: process.env.JWT_SECRET, JWT_EXPIRE: process.env.JWT_EXPIRE };
  let server;
  let baseUrl;
  let queries;

  before(async () => {
    process.env.JWT_SECRET = secret;
    process.env.JWT_EXPIRE = '1h';
    const harness = express();
    // Admin resources are owned by later tasks. Exercise the real shared
    // middleware here without inventing a new production admin endpoint.
    harness.get('/admin-probe', protect, adminOnly, (req, res) => {
      res.json({ data: { id: req.user.id, role: req.user.role } });
    });
    harness.get('/wrong-order-probe', adminOnly, auth, (req, res) => {
      res.json({ data: 'must not reach this handler' });
    });
    harness.use(app);
    harness.use(errorMiddleware);
    server = http.createServer(harness).listen(0, '127.0.0.1');
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(() => {
    saved.clear();
    queries = [];
    for (const role of ['customer', 'admin']) {
      saved.set(ids[role], {
        _id: ids[role], username: role, email: `${role}@example.com`,
        password: passwordHash, role, tokens: [], isVerified: true,
        resetPasswordToken: 'private-reset-token', resetPasswordExpire: new Date(),
        otp: 'private-otp', userData: { password: 'private-temporary-password' }
      });
    }
    mock.method(User.Query.prototype, 'exec', async function () {
      assert.equal(this.op, 'findOne');
      const filter = this.getFilter();
      queries.push(filter);
      const record = [...saved.values()].find((row) => Object.entries(filter).every(([key, value]) => {
        if (key === 'tokens') return row.tokens.includes(value);
        return String(row[key]) === String(value);
      }));
      if (!record) return null;
      const user = User.hydrate(record);
      if (!this.projection()?.['+password']) user.password = undefined;
      return user;
    });
    mock.method(User.prototype, 'save', async function () {
      saved.set(this.id, { ...saved.get(this.id), ...this.toObject() });
      return this;
    });
  });

  afterEach(() => mock.restoreAll());

  after(() => {
    mock.restoreAll();
    server?.closeAllConnections();
    server?.close();
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  async function request(path, { token, body, method = 'GET', authorization } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(authorization ? { Authorization: authorization } : {})
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    return { status: response.status, body: await response.json() };
  }

  function login(role = 'customer', extra = {}, route = '/api/v1/auth/login') {
    return request(route, { method: 'POST', body: { email: `${role}@example.com`, password, ...extra } });
  }

  function storedToken(role, claims = {}, options = {}) {
    const token = jwt.sign({ _id: ids[role], role, ...claims }, secret, { expiresIn: '1h', ...options });
    saved.get(ids[role]).tokens.push(token);
    return token;
  }

  function assertSafeUser(user) {
    for (const field of ['password', 'tokens', 'resetPasswordToken', 'resetPasswordExpire', 'otp', 'userData']) {
      assert.equal(Object.hasOwn(user, field), false, `${field} must stay private`);
    }
  }

  for (const role of ['customer', 'admin']) {
    it(`authenticates ${role} through shared Login and returns a stored, valid JWT`, async () => {
      const response = await login(role);
      assert.equal(response.status, 200);
      const { user, accessToken } = response.body.data;
      assert.equal(user.id, ids[role]);
      assert.equal(user.role, role);
      assertSafeUser(user);
      const decoded = jwt.verify(accessToken, secret);
      assert.equal(decoded._id, ids[role]);
      assert.equal(decoded.role, role);
      assert.ok(decoded.exp > decoded.iat);
      assert.ok(saved.get(ids[role]).tokens.includes(accessToken));
      assert.equal(response.body.token, accessToken, 'preserve the existing token field');
    });

    it(`keeps loginAdmin as a public shared-Login compatibility alias for ${role}`, async () => {
      const response = await login(role, {}, '/api/v1/auth/loginAdmin');
      assert.equal(response.status, 200);
      assert.equal(response.body.data.user.role, role);
      assertSafeUser(response.body.data.user);
    });
  }

  it('ignores a client-supplied admin role and user ID', async () => {
    const response = await login('customer', { role: 'admin', _id: ids.admin });
    assert.equal(response.status, 200);
    assert.equal(response.body.data.user.role, 'customer');
    assert.equal(jwt.verify(response.body.token, secret)._id, ids.customer);
    assert.equal((await request('/admin-probe', { token: response.body.token })).status, 403);
  });

  it('normalizes Login email without modifying the password', async () => {
    const response = await login('customer', { email: ' CUSTOMER@EXAMPLE.COM ' });
    assert.equal(response.status, 200);
  });

  it('returns the same 401 error for an unknown account and incorrect password', async () => {
    const unknown = await login('customer', { email: 'missing@example.com' });
    const incorrect = await login('customer', { password: 'WrongPassword123!' });
    assert.equal(unknown.status, 401);
    assert.deepEqual(unknown, incorrect);
    assert.equal(unknown.body.error.code, 'INVALID_CREDENTIALS');
    assert.ok([...saved.values()].every((user) => user.tokens.length === 0));
  });

  for (const body of [{}, { email: 'customer@example.com' }, { email: { $ne: null }, password }, { email: 'invalid', password }, { email: 'customer@example.com', password: 123 }]) {
    it(`rejects invalid Login input: ${JSON.stringify(body)}`, async () => {
      const response = await request('/api/v1/auth/login', { method: 'POST', body });
      assert.equal(response.status, 422);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      assert.equal(queries.length, 0);
    });
  }

  it('rejects a missing JWT on protected and admin resources with 401', async () => {
    for (const path of ['/api/v1/auth/me', '/admin-probe']) {
      const response = await request(path);
      assert.equal(response.status, 401);
      assert.equal(response.body.error.code, 'UNAUTHENTICATED');
    }
  });

  it('rejects malformed Bearer headers', async () => {
    const token = storedToken('customer');
    for (const authorization of [token, `Basic ${token}`, 'Bearer', `Bearer ${token} extra`]) {
      assert.equal((await request('/api/v1/auth/me', { authorization })).status, 401);
    }
    assert.equal(queries.length, 0);
  });

  it('rejects invalid, incorrectly signed, expired, and unsupported-algorithm JWTs', async () => {
    const wrongSignature = jwt.sign({ _id: ids.customer }, 'different-test-secret');
    const expired = storedToken('customer', {}, { expiresIn: -1 });
    const wrongAlgorithm = storedToken('customer', {}, { algorithm: 'HS384' });
    for (const token of ['not-a-jwt', wrongSignature, expired, wrongAlgorithm]) {
      assert.equal((await request('/api/v1/auth/me', { token })).status, 401);
    }
    assert.equal(queries.length, 0);
  });

  it('rejects signed JWTs without a valid user identity', async () => {
    for (const claims of [{}, { _id: 'invalid-id' }, { _id: { $ne: null } }]) {
      const token = jwt.sign(claims, secret);
      assert.equal((await request('/api/v1/auth/me', { token })).status, 401);
    }
    assert.equal(queries.length, 0);
  });

  it('returns the correct sanitized identity from the actual /auth/me route', async () => {
    const response = await request('/api/v1/auth/me', { token: storedToken('customer') });
    assert.equal(response.status, 200);
    assert.equal(response.body.data.user.id, ids.customer);
    assert.equal(response.body.data.user.email, 'customer@example.com');
    assertSafeUser(response.body.data.user);
  });

  it('rejects unregistered tokens and deleted accounts', async () => {
    const token = storedToken('customer');
    saved.get(ids.customer).tokens = [];
    assert.equal((await request('/api/v1/auth/me', { token })).status, 401);
    saved.delete(ids.customer);
    assert.equal((await request('/api/v1/auth/me', { token })).status, 401);
  });

  it('denies a customer with 403 and permits an admin after authentication', async () => {
    const customer = await request('/admin-probe', { token: storedToken('customer') });
    assert.equal(customer.status, 403);
    assert.equal(customer.body.error.code, 'FORBIDDEN');
    const admin = await request('/admin-probe', { token: storedToken('admin') });
    assert.equal(admin.status, 200);
    assert.deepEqual(admin.body, { data: { id: ids.admin, role: 'admin' } });
  });

  it('uses the current database role rather than a stale JWT role', async () => {
    const token = storedToken('admin');
    saved.get(ids.admin).role = 'customer';
    assert.equal((await request('/admin-probe', { token })).status, 403);
    assert.ok(queries.every((filter) => !Object.hasOwn(filter, 'role')));
  });

  it('fails closed with 401 when adminOnly is accidentally placed before auth', async () => {
    assert.equal((await request('/wrong-order-probe')).status, 401);
    assert.equal((await request('/wrong-order-probe', { token: storedToken('admin') })).status, 401);
    assert.equal((await request('/admin-probe', { token: storedToken('admin') })).status, 200);
  });

  it('invalidates the current JWT on logout while preserving other sessions', async () => {
    const token = storedToken('customer', { session: 'current' });
    const otherToken = storedToken('customer', { session: 'other' });
    assert.equal((await request('/api/v1/auth/logout', { method: 'POST', token })).status, 200);
    assert.equal((await request('/api/v1/auth/me', { token })).status, 401);
    assert.equal((await request('/api/v1/auth/me', { token: otherToken })).status, 200);
  });

  it('preserves logoutAll revocation', async () => {
    const token = storedToken('customer', { session: 'current' });
    const otherToken = storedToken('customer', { session: 'other' });
    assert.equal((await request('/api/v1/auth/logoutAll', { method: 'POST', token })).status, 200);
    assert.equal((await request('/api/v1/auth/me', { token })).status, 401);
    assert.equal((await request('/api/v1/auth/me', { token: otherToken })).status, 401);
  });

  it('does not expose internal Login errors or issue a token when persistence fails', async () => {
    mock.method(User.prototype, 'save', async () => { throw new Error('private-database-detail'); });
    const response = await login();
    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
    assert.equal(saved.get(ids.customer).tokens.length, 0);
  });

  it('reports a database lookup failure as a safe server error, not bad credentials', async () => {
    mock.method(User.Query.prototype, 'exec', async () => { throw new Error('private-query-detail'); });
    const response = await request('/api/v1/auth/me', { token: storedToken('customer') });
    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });
});
