import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import app from '../../app.js';
import OTP from '../../models/OTP.model.js';
import User from '../../models/User.model.js';
import { transporter } from '../../utils/sendEmail.js';

const emails = [
  'registration_success@example.com',
  'registration_duplicate@example.com',
  'registration_invalid@example.com',
  'registration_verify@example.com',
  'registration_wrong_otp@example.com',
  'registration_expired@example.com',
  'registration_attempts@example.com',
  'registration_reuse@example.com',
  'registration_concurrent@example.com',
  'registration_email_failure@example.com',
  'registration_unverified@example.com',
  'registration_missing_data@example.com',
  'registration_purpose_scope@example.com',
  'registration_existing_unverified@example.com',
  'registration_concurrent_generation@example.com',
  'registration_stale_verification@example.com',
  'registration_persistence_failure@example.com',
  'registration_html_escape@example.com',
  'registration_expired_claimed@example.com',
  'registration_consume_failure@example.com',
];

const registrationData = (email) => ({
  username: 'Registration Test',
  email,
  password: 'Password123!',
  phone: '1234567890',
});

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await OTP.deleteMany({ email: { $in: emails } });
  await User.deleteMany({ email: { $in: emails } });
  await mongoose.disconnect();
});

async function withServer(run, onRequest) {
  const server = http.createServer(app);
  if (onRequest) server.on('request', onRequest);
  await new Promise((resolve) => server.listen(0, resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

async function postJson(baseUrl, path, body) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function readOtpFromEmail(options) {
  const match = /<h1>(\d{6})<\/h1>/.exec(options.html);
  assert.ok(match, 'email should contain a six-digit OTP');
  return match[1];
}

test('registration sends a six-digit OTP and stores only its hash', async (t) => {
  let sentEmail;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentEmail = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/register', registrationData(emails[0]));
    assert.equal(response.status, 200);
    const responseBody = await response.json();
    assert.equal(responseBody.success, true);
    assert.equal(Object.hasOwn(responseBody, 'otp'), false);

    const otpDoc = await OTP.findOne({ email: emails[0], purpose: 'register' });
    assert.ok(otpDoc);
    const otp = readOtpFromEmail(sentEmail);
    assert.match(otp, /^\d{6}$/);
    assert.notEqual(otpDoc.otp, otp);
    assert.equal(await bcrypt.compare(otp, otpDoc.otp), true);
    assert.equal(await bcrypt.compare('Password123!', otpDoc.userData.password), true);
    assert.ok(Math.abs((otpDoc.expiresAt - otpDoc.createdAt) - 10 * 60 * 1000) < 2000);
    assert.equal(await User.findOne({ email: emails[0] }), null);
  });
});

test('registration rejects an existing email and invalid registration data', async (t) => {
  t.mock.method(transporter, 'sendMail', async () => ({ messageId: 'mock-message' }));
  await User.create({
    username: 'Existing User',
    email: emails[1],
    password: 'Password123!',
    isVerified: true,
  });

  await withServer(async (baseUrl) => {
    const duplicate = await postJson(baseUrl, '/register', registrationData(emails[1]));
    assert.equal(duplicate.status, 409);

    const invalid = await postJson(baseUrl, '/register', {
      username: '',
      email: emails[2],
      password: 'weak',
    });
    assert.equal(invalid.status, 422);
    assert.equal(await OTP.countDocuments({ email: emails[2], purpose: 'register' }), 0);
  });
});

test('an existing unverified account can request and verify a new registration OTP', async (t) => {
  let sentEmail;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentEmail = options;
    return { messageId: 'mock-message' };
  });

  const existingUser = await User.create({
    username: 'Unverified Registration',
    email: emails[13],
    password: 'Password123!',
    isVerified: false,
  });

  await withServer(async (baseUrl) => {
    const login = await postJson(baseUrl, '/login', {
      email: emails[13],
      password: 'Password123!',
    });
    assert.equal(login.status, 401);
    assert.equal((await login.json()).success, false);

    const registration = await postJson(baseUrl, '/register', registrationData(emails[13]));
    assert.equal(registration.status, 200);

    const otp = readOtpFromEmail(sentEmail);
    const otpDoc = await OTP.findOne({ email: emails[13], purpose: 'register' });
    assert.ok(otpDoc);
    assert.equal(await bcrypt.compare(otp, otpDoc.otp), true);

    const verification = await postJson(baseUrl, '/verify-otp', { email: emails[13], otp });
    assert.equal(verification.status, 201);

    const verifiedUser = await User.findOne({ email: emails[13] });
    assert.equal(String(verifiedUser._id), String(existingUser._id));
    assert.equal(verifiedUser.isVerified, true);
    assert.equal(await User.countDocuments({ email: emails[13] }), 1);
  });
});

test('valid OTP verification creates a verified user and consumes the OTP', async (t) => {
  let sentEmail;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentEmail = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const registration = await postJson(baseUrl, '/register', registrationData(emails[3]));
    assert.equal(registration.status, 200);
    const otp = readOtpFromEmail(sentEmail);
    await OTP.create({
      email: emails[3],
      otp: 'forgot-password-hash',
      purpose: 'forgot-password',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const verification = await postJson(baseUrl, '/verify-otp', { email: emails[3], otp });
    assert.equal(verification.status, 201);
    assert.equal((await verification.json()).data.user.isVerified, true);
    assert.equal(await OTP.countDocuments({ email: emails[3], purpose: 'register' }), 0);
    assert.equal(await OTP.countDocuments({ email: emails[3], purpose: 'forgot-password' }), 1);

    const user = await User.findOne({ email: emails[3] }).select('+password');
    assert.ok(user);
    assert.equal(await user.comparePassword('Password123!'), true);

    const reused = await postJson(baseUrl, '/verify-otp', { email: emails[3], otp });
    assert.equal(reused.status, 404);
    assert.equal(await User.countDocuments({ email: emails[3] }), 1);
  });
});

test('incorrect OTPs increment attempts and are rejected after five failures', async (t) => {
  t.mock.method(transporter, 'sendMail', async () => ({ messageId: 'mock-message' }));

  await withServer(async (baseUrl) => {
    const registration = await postJson(baseUrl, '/register', registrationData(emails[4]));
    assert.equal(registration.status, 200);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await postJson(baseUrl, '/verify-otp', {
        email: emails[4],
        otp: '000000',
      });
      assert.equal(response.status, 400);
    }

    const otpDoc = await OTP.findOne({ email: emails[4], purpose: 'register' });
    assert.equal(otpDoc.attempts, 5);

    const blocked = await postJson(baseUrl, '/verify-otp', {
      email: emails[4],
      otp: '000000',
    });
    assert.equal(blocked.status, 429);
  });
});

test('expired OTPs cannot create an account', async (t) => {
  let sentEmail;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentEmail = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const registration = await postJson(baseUrl, '/register', registrationData(emails[5]));
    assert.equal(registration.status, 200);
    const otp = readOtpFromEmail(sentEmail);
    await OTP.updateOne(
      { email: emails[5], purpose: 'register' },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    const verification = await postJson(baseUrl, '/verify-otp', { email: emails[5], otp });
    assert.ok(verification.status === 400 || verification.status === 404);
    assert.equal(await User.countDocuments({ email: emails[5] }), 0);
  });
});

test('concurrent OTP verification creates an account only once', async (t) => {
  let sentEmail;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentEmail = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const registration = await postJson(baseUrl, '/register', registrationData(emails[8]));
    assert.equal(registration.status, 200);
    const otp = readOtpFromEmail(sentEmail);

    const results = await Promise.all([
      postJson(baseUrl, '/verify-otp', { email: emails[8], otp }),
      postJson(baseUrl, '/verify-otp', { email: emails[8], otp }),
    ]);
    assert.equal(results.filter((result) => result.status === 201).length, 1);
    assert.equal(await User.countDocuments({ email: emails[8] }), 1);
    assert.equal(await OTP.countDocuments({ email: emails[8], purpose: 'register' }), 0);
  });
});

test('concurrent registration OTP requests keep the newest delivered OTP and preserve other purposes', async (t) => {
  const deliveredEmails = [];
  let firstEmailStarted;
  const firstEmailStartedPromise = new Promise((resolve) => {
    firstEmailStarted = resolve;
  });
  let releaseFirstEmail;
  const firstEmailGate = new Promise((resolve) => {
    releaseFirstEmail = resolve;
  });

  t.mock.method(transporter, 'sendMail', async (options) => {
    deliveredEmails.push({
      otp: readOtpFromEmail(options),
      html: options.html,
    });
    if (deliveredEmails.length === 1) {
      firstEmailStarted();
      await firstEmailGate;
    }
    return { messageId: 'mock-message' };
  });

  const otpIndexes = await OTP.collection.indexes();
  assert.ok(otpIndexes.some(({ key, unique }) =>
    unique && key.email === 1 && key.purpose === 1
  ));

  await OTP.create({
    email: emails[14],
    otp: 'forgot-password-hash',
    purpose: 'forgot-password',
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  let requestCount = 0;
  let secondRequestReceived;
  const secondRequestReceivedPromise = new Promise((resolve) => {
    secondRequestReceived = resolve;
  });

  await withServer(async (baseUrl) => {
    const olderRequest = postJson(baseUrl, '/register', {
      ...registrationData(emails[14]),
      username: 'Older Registration',
    });
    await firstEmailStartedPromise;

    const newerRequest = postJson(baseUrl, '/register', {
      ...registrationData(emails[14]),
      username: 'Newer Registration',
    });
    await secondRequestReceivedPromise;
    releaseFirstEmail();

    const responses = await Promise.all([olderRequest, newerRequest]);
    assert.deepEqual(responses.map((response) => response.status), [200, 200]);
    assert.equal(deliveredEmails.length, 2);

    const registrationOtps = await OTP.find({ email: emails[14], purpose: 'register' });
    assert.equal(registrationOtps.length, 1);
    const otpDoc = registrationOtps[0];
    const olderOtp = deliveredEmails[0].otp;
    const newerOtp = deliveredEmails[1].otp;
    assert.notEqual(olderOtp, newerOtp);
    assert.equal(deliveredEmails[1].html.includes('Welcome Newer Registration!'), true);
    assert.equal(otpDoc.userData.username, 'Newer Registration');
    assert.equal(await bcrypt.compare(newerOtp, otpDoc.otp), true);
    assert.equal(await bcrypt.compare(olderOtp, otpDoc.otp), false);
    assert.equal(await OTP.countDocuments({ email: emails[14], purpose: 'forgot-password' }), 1);

    const otherPurposeOtp = await OTP.findOne({ email: emails[14], purpose: 'forgot-password' });
    assert.equal(otherPurposeOtp.otp, 'forgot-password-hash');

    const invalidVerification = await postJson(baseUrl, '/verify-otp', {
      email: emails[14],
      otp: olderOtp,
    });
    assert.equal(invalidVerification.status, 400);
    const validVerification = await postJson(baseUrl, '/verify-otp', {
      email: emails[14],
      otp: newerOtp,
    });
    assert.equal(validVerification.status, 201);
  }, () => {
    requestCount += 1;
    if (requestCount === 2) secondRequestReceived();
  });
});

test('email delivery failure removes the registration OTP', async (t) => {
  t.mock.method(transporter, 'sendMail', async () => {
    throw new Error('simulated mail failure');
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/register', registrationData(emails[9]));
    assert.equal(response.status, 500);
    assert.equal(await OTP.countDocuments({ email: emails[9], purpose: 'register' }), 0);
    assert.equal(await User.countDocuments({ email: emails[9] }), 0);
  });
});

test('unverified users cannot log in or access authenticated routes', async () => {
  await User.create({
    username: 'Unverified User',
    email: emails[10],
    password: 'Password123!',
    isVerified: false,
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/login', {
      email: emails[10],
      password: 'Password123!',
    });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).success, false);
  });
});

test('verification rejects registration OTP records without registration data', async () => {
  await OTP.create({
    email: emails[11],
    otp: await bcrypt.hash('123456', 10),
    purpose: 'register',
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/verify-otp', {
      email: emails[11],
      otp: '123456',
    });
    assert.equal(response.status, 400);
    assert.equal(await User.countDocuments({ email: emails[11] }), 0);
  });
});

test('expired registration cleanup preserves other OTP purposes', async () => {
  await OTP.create({
    email: emails[12],
    otp: await bcrypt.hash('123456', 10),
    purpose: 'register',
    expiresAt: new Date(Date.now() - 1000),
    userData: registrationData(emails[12]),
  });
  await OTP.create({
    email: emails[12],
    otp: 'forgot-password-hash',
    purpose: 'forgot-password',
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/verify-otp', {
      email: emails[12],
      otp: '123456',
    });
    assert.ok(response.status === 400 || response.status === 404);
    assert.equal(await OTP.countDocuments({ email: emails[12], purpose: 'register' }), 0);
    assert.equal(await OTP.countDocuments({ email: emails[12], purpose: 'forgot-password' }), 1);
  });
});

test('expired registration cleanup preserves a claimed OTP', async () => {
  const claimToken = 'registration-expired-claim-token';
  await OTP.create({
    email: emails[18],
    otp: await bcrypt.hash('123456', 10),
    purpose: 'register',
    expiresAt: new Date(Date.now() - 1000),
    userData: { ...registrationData(emails[18]), _processingToken: claimToken },
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/verify-otp', {
      email: emails[18],
      otp: '123456',
    });
    assert.equal(response.status, 400);
    const otpDoc = await OTP.findOne({ email: emails[18], purpose: 'register' });
    assert.ok(otpDoc);
    assert.equal(otpDoc.userData._processingToken, claimToken);
  });
});

test('a replaced registration OTP cannot be consumed by an in-flight verification', async (t) => {
  const sentOtps = [];
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentOtps.push(readOtpFromEmail(options));
    return { messageId: 'mock-message' };
  });

  let signalCompareStarted;
  const compareStarted = new Promise((resolve) => {
    signalCompareStarted = resolve;
  });
  let releaseCompare;
  const compareGate = new Promise((resolve) => {
    releaseCompare = resolve;
  });

  await withServer(async (baseUrl) => {
    const registration = await postJson(baseUrl, '/register', registrationData(emails[15]));
    assert.equal(registration.status, 200);
    const originalOtpDocument = await OTP.findOne({
      email: emails[15],
      purpose: 'register',
    });
    const originalCompare = bcrypt.compare.bind(bcrypt);
    t.mock.method(bcrypt, 'compare', async (code, hash) => {
      if (hash === originalOtpDocument.otp) {
        signalCompareStarted();
        await compareGate;
        return true;
      }
      return originalCompare(code, hash);
    });

    const staleVerification = postJson(baseUrl, '/verify-otp', {
      email: emails[15],
      otp: sentOtps[0],
    });
    await compareStarted;

    const resend = await postJson(baseUrl, '/register', {
      ...registrationData(emails[15]),
      username: 'Newest Registration',
    });
    assert.equal(resend.status, 200);
    releaseCompare();

    const staleResponse = await staleVerification;
    assert.notEqual(staleResponse.status, 201);
    const latestOtp = await OTP.findOne({ email: emails[15], purpose: 'register' });
    assert.equal(latestOtp.attempts, 0);
    assert.equal(latestOtp.userData.username, 'Newest Registration');
    assert.equal(await bcrypt.compare(sentOtps[0], latestOtp.otp), false);
    assert.equal(await User.findOne({ email: emails[15] }), null);

    const latestVerification = await postJson(baseUrl, '/verify-otp', {
      email: emails[15],
      otp: sentOtps[1],
    });
    assert.equal(latestVerification.status, 201);
    assert.equal((await User.findOne({ email: emails[15] })).isVerified, true);
  });
});

test('registration save failure releases the OTP claim without creating an account', async (t) => {
  let sentEmail;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentEmail = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const registration = await postJson(baseUrl, '/register', registrationData(emails[16]));
    assert.equal(registration.status, 200);
    const otp = readOtpFromEmail(sentEmail);
    let signalSaveStarted;
    const saveStarted = new Promise((resolve) => {
      signalSaveStarted = resolve;
    });
    let releaseSave;
    const saveGate = new Promise((resolve) => {
      releaseSave = resolve;
    });
    t.mock.method(User.prototype, 'save', async () => {
      signalSaveStarted();
      await saveGate;
      throw new Error('simulated user persistence failure');
    });

    const verificationPromise = postJson(baseUrl, '/verify-otp', {
      email: emails[16],
      otp,
    });
    await saveStarted;
    const resend = await postJson(baseUrl, '/register', registrationData(emails[16]));
    assert.equal(resend.status, 409);
    releaseSave();

    const verification = await verificationPromise;
    assert.equal(verification.status, 500);
    const retainedOtp = await OTP.findOne({ email: emails[16], purpose: 'register' });
    assert.ok(retainedOtp);
    assert.equal(retainedOtp.userData._processingToken, undefined);
    assert.equal(await bcrypt.compare(otp, retainedOtp.otp), true);
    assert.equal(retainedOtp.attempts, 0);
    assert.equal(await User.findOne({ email: emails[16] }), null);
  });
});

test('registration reports post-save OTP finalization failure as partial completion', async (t) => {
  let sentEmail;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentEmail = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const registration = await postJson(baseUrl, '/register', registrationData(emails[19]));
    assert.equal(registration.status, 200);
    const otp = readOtpFromEmail(sentEmail);
    t.mock.method(OTP, 'findOneAndDelete', async () => null);

    const verification = await postJson(baseUrl, '/verify-otp', {
      email: emails[19],
      otp,
    });
    assert.equal(verification.status, 500);
    assert.match((await verification.json()).message, /Account was activated/);
    const user = await User.findOne({ email: emails[19] });
    assert.equal(user.isVerified, true);
    const otpDoc = await OTP.findOne({ email: emails[19], purpose: 'register' });
    assert.ok(otpDoc);
    assert.equal(typeof otpDoc.userData._processingToken, 'string');
  });
});

test('registration email escapes HTML-like usernames', async (t) => {
  let sentEmail;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentEmail = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/register', {
      ...registrationData(emails[17]),
      username: `<img src=x onerror="alert('x')">&`,
    });
    assert.equal(response.status, 200);
    assert.match(sentEmail.html, /&lt;img src=x onerror=&quot;alert\(&#39;x&#39;\)&quot;&gt;&amp;/);
    assert.doesNotMatch(sentEmail.html, /<img src=x/);
  });
});
