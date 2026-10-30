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
  await User.deleteMany({ email: 'logout_route_test@gmail.com' });
  await mongoose.connection.close();
});

test('POST /api/v1/auth/logout & logoutAll - Route Test', async () => {
  const server = http.createServer(app).listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1/auth`;

  try {
    await User.deleteMany({ email: 'logout_route_test@gmail.com' });
    await User.create({
      username: 'Logout Test User',
      email: 'logout_route_test@gmail.com',
      password: 'Password123!',
      role: 'customer'
    });

    const loginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'logout_route_test@gmail.com', password: 'Password123!' })
    });
    const token = (await loginRes.json()).token;

    //* =======================================================
    // *Logout
    // with token
    const logoutRes = await fetch(`${baseUrl}/logout`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const logoutData = await logoutRes.json();

    assert.equal(logoutRes.status, 200, 'Logout should return 200');
    assert.equal(logoutData.success, true);

    // without token
    const unauthLogoutRes = await fetch(`${baseUrl}/logout`, { method: 'POST' });
    assert.equal(unauthLogoutRes.status, 401, 'Should reject logout without token');

    //* =======================================================
    //* LogoutAll
    const loginRes2 = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'logout_route_test@gmail.com', password: 'Password123!' })
    });
    const token2 = (await loginRes2.json()).token;

    // with token
    const logoutAllRes = await fetch(`${baseUrl}/logoutAll`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token2}` }
    });
    assert.equal(logoutAllRes.status, 200, 'LogoutAll should return 200');
    // without token
    const unauthLogoutAllRes = await fetch(`${baseUrl}/logoutAll`, { method: 'POST' });
    assert.equal(unauthLogoutAllRes.status, 401, 'Should reject logoutAll without token');
    //* =======================================================

  } finally {
    server.close();
  }
});