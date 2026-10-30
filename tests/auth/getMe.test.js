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
  await User.deleteMany({ email: 'me_route_test@gmail.com' });
  await mongoose.connection.close();
});

test('Auth Module Tests - GetMe', async () => {
  const server = http.createServer(app).listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1/auth`;

  try {
    await User.deleteMany({ email: 'me_route_test@gmail.com' });
    await User.create({
      username: 'Me Test User',
      email: 'me_route_test@gmail.com',
      password: 'Password123!',
      role: 'customer'
    });

    const loginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'me_route_test@gmail.com', password: 'Password123!' })
    });
    const token = (await loginRes.json()).token;

    //* =======================================================
    // with token
    const meRes = await fetch(`${baseUrl}/me`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const meData = await meRes.json();

    assert.equal(meRes.status, 200, 'Should return status 200 with valid token');
    assert.equal(meData.data.user.email, 'me_route_test@gmail.com');

    // without token
    const unauthRes = await fetch(`${baseUrl}/me`, { method: 'GET' });
    assert.equal(unauthRes.status, 401, 'Should return 401 when no token provided');
    //* =======================================================

  } finally {
    server.close();
  }
});