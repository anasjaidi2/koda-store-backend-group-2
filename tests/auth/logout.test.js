import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import app from '../../app.js';
import mongoose from 'mongoose';
import User from '../../models/User.model.js';

process.env.JWT_SECRET ||= 'test-jwt-secret';

const email = 'logout_route_test@gmail.com';

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await User.deleteMany({ email });
  await mongoose.disconnect();
});

test('logout revokes JWT and invalid/expired credentials return 401', async () => {
  const server = http.createServer(app).listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
  const withToken = (path, token, method = 'GET') => fetch(`${baseUrl}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` }
  });
  const login = async () => {
    const res = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Password123!' })
    });
    assert.equal(res.status, 200);
    return (await res.json()).data.accessToken;
  };

  try {
    await User.deleteMany({ email });
    const user = await User.create({
      username: 'Logout Test User',
      email,
      password: 'Password123!',
      role: 'customer',
      isVerified: true
    });

    const token = await login();
    assert.equal((await withToken('/me', token)).status, 200);
    assert.equal((await withToken('/logout', token, 'POST')).status, 200);
    assert.equal((await withToken('/me', token)).status, 401, 'logged-out JWT must be revoked');

    const token2 = await login();
    const token3 = await login();
    assert.equal((await withToken('/logoutAll', token2, 'POST')).status, 200);
    assert.equal((await withToken('/me', token2)).status, 401);
    assert.equal((await withToken('/me', token3)).status, 401);

    assert.equal((await fetch(`${baseUrl}/logout`, { method: 'POST' })).status, 401);
    assert.equal((await withToken('/me', 'not-a-jwt')).status, 401);
    assert.equal((await withToken('/me', jwt.sign(
      { _id: String(user._id), role: 'customer' },
      process.env.JWT_SECRET, { expiresIn: -1 }
    ))).status, 401);
    assert.equal((await fetch(`${baseUrl}/me`, {
      headers: { Authorization: 'Basic abc' }
    })).status, 401);
  } finally {
    server.close();
  }
});
