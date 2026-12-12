import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.model.js';

const emailA = 'profile_test_a@gmail.com';
const emailB = 'profile_test_b@gmail.com';

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await User.deleteMany({ email: { $in: [emailA, emailB] } });
  await mongoose.disconnect();
});

test('Customer can view/update profile and manage addresses safely', async () => {
  const server = http.createServer(app).listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  try {
    await User.deleteMany({ email: { $in: [emailA, emailB] } });

    await User.create({
      isVerified: true,
      username: 'User A',
      email: emailA,
      password: 'Password123!',
      role: 'customer'
    });

    await User.create({
      isVerified: true,
      username: 'User B',
      email: emailB,
      password: 'Password123!',
      role: 'customer'
    });

    const loginA = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailA, password: 'Password123!' })
    });
    const tokenA = (await loginA.json()).data.accessToken;

    const loginB = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailB, password: 'Password123!' })
    });
    const tokenB = (await loginB.json()).data.accessToken;

    const getProfileRes = await fetch(`${baseUrl}/users/profile`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(getProfileRes.status, 200);

    const updateProfileRes = await fetch(`${baseUrl}/users/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({ username: 'Updated User A', phone: '+201000000000' })
    });
    assert.equal(updateProfileRes.status, 200);
    assert.equal((await updateProfileRes.json()).data.user.username, 'Updated User A');

    const forbiddenFieldRes = await fetch(`${baseUrl}/users/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({ role: 'admin' })
    });
    assert.equal(forbiddenFieldRes.status, 422);

    const addAddrRes = await fetch(`${baseUrl}/users/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({
        street: '10 Tahrir St',
        city: 'Cairo',
        state: 'Cairo',
        postalCode: '11511',
        country: 'Egypt',
        isDefault: true
      })
    });
    assert.equal(addAddrRes.status, 201);
    const createdAddress = (await addAddrRes.json()).data.address;
    assert.equal(createdAddress.city, 'Cairo');

    const updateAddrRes = await fetch(`${baseUrl}/users/addresses/${createdAddress._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({
        street: '25 Nile Corniche',
        city: 'Giza',
        state: 'Giza',
        postalCode: '12511',
        country: 'Egypt',
        isDefault: true
      })
    });
    assert.equal(updateAddrRes.status, 200);
    assert.equal((await updateAddrRes.json()).data.address.city, 'Giza');

    
    const unsetSingleDefaultRes = await fetch(`${baseUrl}/users/addresses/${createdAddress._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({ isDefault: false })
    });
    assert.equal(unsetSingleDefaultRes.status, 200);
    const unsetSingleBody = await unsetSingleDefaultRes.json();
    assert.equal(unsetSingleBody.data.address.isDefault, true);
    assert.equal(unsetSingleBody.data.addresses.filter((a) => a.isDefault).length, 1);

    const secondAddrRes = await fetch(`${baseUrl}/users/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({
        street: '50 Maadi St',
        city: 'Cairo',
        state: 'Cairo',
        postalCode: '11728',
        country: 'Egypt',
        isDefault: false
      })
    });
    assert.equal(secondAddrRes.status, 201);
    const secondAddress = (await secondAddrRes.json()).data.address;

    const unsetFirstDefaultRes = await fetch(`${baseUrl}/users/addresses/${createdAddress._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({ isDefault: false })
    });
    assert.equal(unsetFirstDefaultRes.status, 200);
    const unsetFirstBody = await unsetFirstDefaultRes.json();
    assert.equal(unsetFirstBody.data.addresses.filter((a) => a.isDefault).length, 1);
    const newDefault = unsetFirstBody.data.addresses.find((a) => a.isDefault);
    assert.equal(String(newDefault._id), String(secondAddress._id));

    const crossUserRes = await fetch(`${baseUrl}/users/addresses/${createdAddress._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`
      },
      body: JSON.stringify({ city: 'Alexandria' })
    });
    assert.equal(crossUserRes.status, 404);

    const deleteAddrRes = await fetch(`${baseUrl}/users/addresses/${createdAddress._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(deleteAddrRes.status, 200);
  } finally {
    server.close();
  }
});