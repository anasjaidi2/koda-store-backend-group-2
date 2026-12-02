import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.model.js';
import Category from '../models/Category.js';

const adminUploadEmail = 'admin_upload_test@gmail.com';

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await Category.deleteMany({ slug: /test-upload-cat/i });
  await User.deleteMany({ email: adminUploadEmail });
  await mongoose.disconnect();
});

test('Rejects non-image uploads and oversized files safely without leaking secrets', async () => {
  const server = http.createServer(app).listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  try {
    await Category.deleteMany({ slug: /test-upload-cat/i });
    await User.deleteMany({ email: adminUploadEmail });

    await User.create({
      username: 'Admin Upload',
      email: adminUploadEmail,
      password: 'Password123!',
      role: 'admin'
    });

    const category = await Category.create({
      name: 'Test Upload Cat',
      slug: 'test-upload-cat'
    });

    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminUploadEmail, password: 'Password123!' })
    });
    const token = (await loginRes.json()).data.accessToken;

    // 1) رفض ملف نصي ليس صورة
    const invalidForm = new FormData();
    invalidForm.append('name', 'Upload Check Product');
    invalidForm.append('shortDescription', 'Short desc');
    invalidForm.append('description', 'Full desc');
    invalidForm.append('price', '200');
    invalidForm.append('stock', '5');
    invalidForm.append('category', String(category._id));
    invalidForm.append('images', new File(['hello world'], 'notes.txt', { type: 'text/plain' }));

    const invalidRes = await fetch(`${baseUrl}/admin/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: invalidForm
    });
    assert.equal(invalidRes.status, 400);
    const invalidBody = await invalidRes.text();
    assert.equal(/CLOUDINARY_API_SECRET|CLOUDINARY_API_KEY|secret/i.test(invalidBody), false);

    // 2) رفض صورة يتجاوز حجمها 5MB
    const largeBuffer = Buffer.alloc(5 * 1024 * 1024 + 10, 1);
    const oversizedForm = new FormData();
    oversizedForm.append('name', 'Large Image Product');
    oversizedForm.append('shortDescription', 'Short desc');
    oversizedForm.append('description', 'Full desc');
    oversizedForm.append('price', '200');
    oversizedForm.append('stock', '5');
    oversizedForm.append('category', String(category._id));
    oversizedForm.append('images', new File([largeBuffer], 'big.png', { type: 'image/png' }));

    const oversizedRes = await fetch(`${baseUrl}/admin/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: oversizedForm
    });
    assert.equal(oversizedRes.status, 400);
    const oversizedBody = await oversizedRes.text();
    assert.equal(/CLOUDINARY_API_SECRET|CLOUDINARY_API_KEY|secret/i.test(oversizedBody), false);
  } finally {
    server.close();
  }
});