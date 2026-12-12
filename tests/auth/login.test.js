import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import app from '../../app.js';
import mongoose from 'mongoose';
import User from '../../models/User.model.js';

process.env.JWT_SECRET ||= 'test-jwt-secret';

const emails = ['login_route_test@gmail.com', 'admin_login_route_test@gmail.com'];

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await User.deleteMany({ email: { $in: emails } });
  await mongoose.disconnect();
});

test('shared Login works for customer/admin, rejects bad credentials and hides secrets', async () => {
  const server = http.createServer(app).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/api/v1/auth/login`;
  const login = (email, password, extra = {}) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, ...extra })
  });

  try {
    await User.deleteMany({ email: { $in: emails } });
    const customer = await User.create({
      username: 'Login Test User',
      email: emails[0],
      password: 'Password123!',
      role: 'customer',
      isVerified: true,
      resetPasswordToken: 'secret-reset-token',
      resetPasswordExpire: new Date(Date.now() + 60000)
    });
    await User.create({
      username: 'Admin Login Test',
      email: emails[1],
      password: 'Password123!',
      role: 'admin',
      isVerified: true
    });

    const res = await login('LOGIN_ROUTE_TEST@GMAIL.COM', 'Password123!');
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.ok(body.data.accessToken);
    assert.equal(body.data.accessToken, body.token);
    assert.equal(body.data.user.role, 'customer');
    assert.equal(jwt.verify(body.data.accessToken, process.env.JWT_SECRET)._id, String(customer._id));
    for (const field of ['password', 'tokens', 'resetPasswordToken', 'resetPasswordExpire']) {
      assert.equal(Object.hasOwn(body.data.user, field), false, field + ' should be private');
    }

    const adminRes = await login(emails[1], 'Password123!');
    assert.equal(adminRes.status, 200);
    assert.equal((await adminRes.json()).data.user.role, 'admin');

    const wrong = await login(emails[0], 'WrongPassword');
    assert.equal(wrong.status, 401);
    const wrongBody = await wrong.json();
    assert.equal(wrongBody.success, false);
    assert.equal(wrongBody.message, 'Invalid email or password.');

    const missing = await login(emails[0], '');
    assert.equal(missing.status, 422);
    assert.equal((await missing.json()).success, false);

    const forgedRole = await login(emails[0], 'Password123!', { role: 'admin' });
    assert.equal(forgedRole.status, 422);
  } finally {
    server.close();
  }
});
