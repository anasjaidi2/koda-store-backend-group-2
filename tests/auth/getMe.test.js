import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../../app.js';
import mongoose from 'mongoose';
import User from '../../models/User.model.js';

process.env.JWT_SECRET ||= 'test-jwt-secret';

const email = 'me_route_test@gmail.com';

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await User.deleteMany({ email });
  await mongoose.disconnect();
});

test('GET /auth/me returns only the signed-in user without private fields', async () => {
  const server = http.createServer(app).listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/auth`;

  try {
    await User.deleteMany({ email });
    await User.create({
      username: 'Me Test User',
      email,
      password: 'Password123!',
      role: 'customer',
      isVerified: true,
      resetPasswordToken: 'private-reset'
    });

    const loginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Password123!' })
    });
    assert.equal(loginRes.status, 200);
    const token = (await loginRes.json()).data.accessToken;

    const meRes = await fetch(`${baseUrl}/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(meRes.status, 200);
    const meUser = (await meRes.json()).data.user;
    assert.equal(meUser.email, email);
    for (const field of ['password', 'tokens', 'resetPasswordToken', 'resetPasswordExpire']) {
      assert.equal(Object.hasOwn(meUser, field), false);
    }

    const guestRes = await fetch(`${baseUrl}/me`);
    assert.equal(guestRes.status, 401);
    assert.equal((await guestRes.json()).success, false);
  } finally {
    server.close();
  }
});
