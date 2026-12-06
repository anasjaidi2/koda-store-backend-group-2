import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import app from '../app.js';
import User from '../models/User.model.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';

const adminUploadEmail = 'admin_upload_test@gmail.com';

const withCloudinaryEnv = (fn) => async () => {
  const prev = {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET
  };
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
  process.env.CLOUDINARY_API_KEY = 'test-key';
  process.env.CLOUDINARY_API_SECRET = 'test-secret';
  try {
    await fn();
  } finally {
    process.env.CLOUDINARY_CLOUD_NAME = prev.cloudName;
    process.env.CLOUDINARY_API_KEY = prev.apiKey;
    process.env.CLOUDINARY_API_SECRET = prev.apiSecret;
  }
};

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await Product.deleteMany({ name: /Upload Test|Large Image|Partial Fail|Save Fail|Keep Stock/i });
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

test(
  'Supports upload & delete success, preserves stock on name-only update, and handles upload/delete failures',
  withCloudinaryEnv(async () => {
    const server = http.createServer(app).listen(0);
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

    let uploadMock;
    let restoreDestroy;

    try {
      await Product.deleteMany({ name: /Upload Test|Partial Fail|Save Fail|Keep Stock/i });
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

      let uploadCounter = 0;
      let shouldFailSecondUpload = false;
      let shouldFailDestroy = false;
      const destroyedIds = [];

      uploadMock = mock.method(cloudinary.uploader, 'upload_stream', (_opts, cb) => {
        uploadCounter += 1;
        const currentIndex = uploadCounter;
        return {
          end: () => {
            if (shouldFailSecondUpload && currentIndex === 2) {
              cb(new Error('Second upload failed'), null);
              return;
            }
            cb(null, {
              public_id: `koda-store/products/img_${currentIndex}`,
              secure_url: `https://res.cloudinary.com/test/image/upload/img_${currentIndex}.png`
            });
          }
        };
      });

      const originalDestroy = cloudinary.uploader.destroy.bind(cloudinary.uploader);
      cloudinary.uploader.destroy = (publicId, opts, cb) => {
        if (shouldFailDestroy) {
          if (typeof cb === 'function') {
            cb(new Error('Cloudinary destroy error'), null);
            return;
          }
          return Promise.reject(new Error('Cloudinary destroy error'));
        }
        destroyedIds.push(publicId);
        if (typeof cb === 'function') {
          cb(null, { result: 'ok' });
          return;
        }
        return Promise.resolve({ result: 'ok' });
      };
      restoreDestroy = () => {
        cloudinary.uploader.destroy = originalDestroy;
      };

      // 1) نجاح رفع صورة وإنشاء منتج بمخزون 12، ثم تعديل الاسم فقط مع بقاء المخزون 12
      const createForm = new FormData();
      createForm.append('name', 'Upload Test Product');
      createForm.append('shortDescription', 'Short desc');
      createForm.append('description', 'Full desc');
      createForm.append('price', '150');
      createForm.append('stock', '12');
      createForm.append('category', String(category._id));
      createForm.append('images', new File(['img-bytes'], 'one.png', { type: 'image/png' }));

      const createRes = await fetch(`${baseUrl}/admin/products`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: createForm
      });
      assert.equal(createRes.status, 201);
      const created = (await createRes.json()).data.product;
      assert.equal(created.stock, 12);
      assert.equal(created.images.length, 1);

      const updateNameOnlyRes = await fetch(`${baseUrl}/admin/products/${created._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name: 'Keep Stock Updated Name' })
      });
      assert.equal(updateNameOnlyRes.status, 200);
      assert.equal((await updateNameOnlyRes.json()).data.product.stock, 12);

      // 2) فشل حذف الصور من Cloudinary يبقي المنتج وصوره موجودة لإعادة المحاولة
      shouldFailDestroy = true;
      const failedDeleteRes = await fetch(`${baseUrl}/admin/products/${created._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(failedDeleteRes.status, 502);
      const stillInDb = await Product.findById(created._id);
      assert.ok(stillInDb);
      assert.equal(stillInDb.images.length, 1);

      // إعادة المحاولة بعد زوال الفشل تنجح وتحذف المنتج وصوره
      shouldFailDestroy = false;
      const retryDeleteRes = await fetch(`${baseUrl}/admin/products/${created._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(retryDeleteRes.status, 200);
      assert.equal(await Product.findById(created._id), null);
      assert.ok(destroyedIds.includes(created.images[0].public_id));

      // 3) رفع صورة ثم فشل صورة لاحقة يحذف الصورة الأولى المرفوعة
      shouldFailSecondUpload = true;
      const partialFailForm = new FormData();
      partialFailForm.append('name', 'Partial Fail Product');
      partialFailForm.append('shortDescription', 'Short desc');
      partialFailForm.append('description', 'Full desc');
      partialFailForm.append('price', '100');
      partialFailForm.append('stock', '3');
      partialFailForm.append('category', String(category._id));
      partialFailForm.append('images', new File(['img-1'], 'a.png', { type: 'image/png' }));
      partialFailForm.append('images', new File(['img-2'], 'b.png', { type: 'image/png' }));

      const partialFailRes = await fetch(`${baseUrl}/admin/products`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: partialFailForm
      });
      assert.equal(partialFailRes.status, 502);
      assert.ok(destroyedIds.some((id) => id.includes('img_')));

      // 4) رفع صورة ثم فشل التحقق يحذف الصورة المرفوعة ولا ينشئ منتجاً
      shouldFailSecondUpload = false;
      const validationFailForm = new FormData();
      validationFailForm.append('shortDescription', 'Short desc');
      validationFailForm.append('description', 'Full desc');
      validationFailForm.append('price', '100');
      validationFailForm.append('stock', '3');
      validationFailForm.append('category', String(category._id));
      validationFailForm.append('images', new File(['img-valid'], 'valid.png', { type: 'image/png' }));

      const beforeCount = await Product.countDocuments();
      const validationFailRes = await fetch(`${baseUrl}/admin/products`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: validationFailForm
      });
      assert.equal(validationFailRes.status, 422);
      assert.equal(await Product.countDocuments(), beforeCount);
      assert.ok(destroyedIds.length >= 2);
    } finally {
      uploadMock?.mock.restore();
      restoreDestroy?.();
      server.close();
    }
  })
);