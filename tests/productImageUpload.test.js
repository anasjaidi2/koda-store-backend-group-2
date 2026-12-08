import test from 'node:test';
import assert from 'node:assert/strict';
import { v2 as cloudinary } from 'cloudinary';
import { uploadProductImages } from '../utils/cloudinaryMedia.js';

test('a partially failed upload removes the image that already uploaded', async (t) => {
  process.env.CLOUDINARY_CLOUD_NAME = 'mock-cloud';
  process.env.CLOUDINARY_API_KEY = 'mock-key';
  process.env.CLOUDINARY_API_SECRET = 'mock-secret';

  let attempts = 0;
  const destroyed = [];
  t.mock.method(cloudinary.uploader, 'upload_stream', (_options, callback) => ({
    end() {
      if (++attempts === 2) return callback(new Error('upload failed'));
      return callback(null, { public_id: 'first-image', secure_url: 'https://example.com/image.jpg' });
    },
  }));
  t.mock.method(cloudinary.uploader, 'destroy', (id, _options, callback) => {
    destroyed.push(id);
    callback(null, { result: 'ok' });
  });

  const files = [{ buffer: Buffer.from('first') }, { buffer: Buffer.from('second') }];
  await assert.rejects(uploadProductImages(files), { code: 'CLOUDINARY_UPLOAD_FAILED', status: 502 });
  assert.deepEqual(destroyed, ['first-image']);
});
