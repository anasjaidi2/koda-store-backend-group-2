import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import User from '../../models/User.model.js';
import { auth, adminOnly } from '../../middleware/auth.middleware.js';

process.env.JWT_SECRET ||= 'test-jwt-secret';

const emails = ['admin_gate_customer_test@gmail.com', 'admin_gate_admin_test@gmail.com'];

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await User.deleteMany({ email: { $in: emails } });
  await mongoose.disconnect();
});

test('auth then adminOnly permits admin but rejects guest and customer', async () => {
  // Admin feature routes are not implemented yet; mount the real middleware on a test-only route.
  const probe = express();
  probe.get('/admin-probe', auth, adminOnly, (req, res) => res.json({ role: req.user.role }));
  const server = probe.listen(0);
  const url = `http://127.0.0.1:${server.address().port}/admin-probe`;
  const check = (token) => fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

  try {
    await User.deleteMany({ email: { $in: emails } });
    const customer = await User.create({
      username: 'Test Customer', email: emails[0], password: 'Password123!', role: 'customer', isVerified: true
    });
    const admin = await User.create({
      username: 'Test Admin', email: emails[1], password: 'Password123!', role: 'admin', isVerified: true
    });

    const guestRes = await check();
    assert.equal(guestRes.status, 401);

    const customerRes = await check(await customer.generateToken());
    assert.equal(customerRes.status, 403);
    assert.equal((await customerRes.json()).success, false);

    const adminRes = await check(await admin.generateToken());
    assert.equal(adminRes.status, 200);
    assert.equal((await adminRes.json()).role, 'admin');
  } finally {
    server.close();
  }
});
