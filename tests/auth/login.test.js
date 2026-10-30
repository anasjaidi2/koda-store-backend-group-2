import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../../app.js';
import mongoose from 'mongoose';
import User from '../../models/User.model.js';

test.before(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
  }
});

test.after(async () => {
  await User.deleteMany({ email: 'login_route_test@gmail.com' });
  await mongoose.connection.close();
});

test('Auth Module Tests - Login', async () => {
  const server = http.createServer(app).listen(0);
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}/api/v1/auth/login`;

  try {
    await User.deleteMany({ email: 'login_route_test@gmail.com' });
    await User.create({
      username: 'Login Test User',
      email: 'login_route_test@gmail.com',
      password: 'Password123!',
      role: 'customer'
    });

    //* =======================================================
    // correct data
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'login_route_test@gmail.com',
        password: 'Password123!'
      })
    });
    const data = await res.json();

    assert.equal(res.status, 200, 'Should return status 200');
    assert.equal(data.success, true);
    assert.ok(data.token, 'Should return a valid JWT token');

    // wrong data
    const failRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'login_route_test@gmail.com',
        password: 'WrongPassword'
      })
    });
    assert.equal(failRes.status, 401, 'Should reject incorrect password with 401');
    //* =======================================================

  } finally {
    server.close();
  }
});