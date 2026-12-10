import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../../app.js';
import mongoose from 'mongoose';
import User from '../../models/User.model.js';

process.env.JWT_SECRET ||= 'test-jwt-secret';

test.before(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
  }
});

test.after(async () => {
  await User.deleteMany({ email: 'delete_route_test@gmail.com' });
  await mongoose.connection.close();
});

test('POST /api/v1/auth/deleteAccount - Route Test', async () => {
  const server = http.createServer(app).listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1/auth`;

  try {
    await User.deleteMany({ email: 'delete_route_test@gmail.com' });
    const user = await User.create({
      username: 'Delete Route User',
      email: 'delete_route_test@gmail.com',
      password: 'Password123!',
      role: 'customer',
      isVerified: true
    });

    const loginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'delete_route_test@gmail.com', password: 'Password123!' })
    });
    const token = (await loginRes.json()).token;

    //* =======================================================
    // with token
    const deleteRes = await fetch(`${baseUrl}/deleteAccount`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const deleteData = await deleteRes.json();

    assert.equal(deleteRes.status, 200, 'Should delete account successfully');
    assert.equal(deleteData.success, true);

    // without token
    const unauthRes = await fetch(`${baseUrl}/deleteAccount`, { method: 'POST' });
    assert.equal(unauthRes.status, 401, 'Should reject delete without token');
    //* =======================================================

    const checkDb = await User.findById(user._id);
    assert.equal(checkDb, null, 'User must be deleted from database');

  } finally {
    server.close();
  }
});