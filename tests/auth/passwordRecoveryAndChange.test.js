import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import OTP from '../../models/OTP.model.js';
import User from '../../models/User.model.js';
import { transporter } from '../../utils/sendEmail.js';
import { claimOTP, consumeOTP } from '../../helpers/auth/otp.js';

process.env.JWT_SECRET ||= 'test-jwt-secret';

const recoveryEmail = 'recovery_route_test@gmail.com';
const unknownEmail = 'unknown_recovery_route_test@gmail.com';
const changeEmail = 'change_password_route_test@gmail.com';
const recoveryFailureEmails = [
  'recovery_attempts_test@gmail.com',
  'recovery_replace_test@gmail.com',
  'recovery_concurrent_test@gmail.com',
  'recovery_mail_failure_test@gmail.com',
  'recovery_save_failure_test@gmail.com',
  'recovery_expired_claimed_test@gmail.com',
  'recovery_consume_failure_test@gmail.com',
  'recovery_unclaimed_expired_test@gmail.com',
  'recovery_finalization_failure_test@gmail.com',
  'recovery_mail_cleanup_test@gmail.com',
  'recovery_claimed_mail_cleanup_test@gmail.com',
  'recovery_cleanup_failure_test@gmail.com',
  'recovery_hash_failure_test@gmail.com',
  'recovery_upsert_failure_test@gmail.com',
  'recovery_lookup_failure_test@gmail.com',
];
const testEmails = [recoveryEmail, unknownEmail, changeEmail, ...recoveryFailureEmails];

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await OTP.deleteMany({ email: { $in: testEmails } });
  await User.deleteMany({ email: { $in: testEmails } });
  await mongoose.disconnect();
});

async function withServer(run) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

async function postJson(baseUrl, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

function readOtp(options) {
  const match = /<h1>(\d{6})<\/h1>/.exec(options.html);
  assert.ok(match);
  return match[1];
}

async function createVerifiedUser(email) {
  return User.create({
    username: 'Recovery Scenario Test',
    email,
    password: 'Password123!',
    isVerified: true,
  });
}

test('forgot password uses a generic response, hashes once, resets atomically, and rejects reuse', async (t) => {
  let sentOptions;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentOptions = options;
    return { messageId: 'mock-message' };
  });

  const recoveryUser = await User.create({
    username: 'Recovery Test',
    email: recoveryEmail,
    password: 'Password123!',
    isVerified: true,
  });
  const existingToken = await recoveryUser.generateToken();

  await withServer(async (baseUrl) => {
    const unknown = await postJson(baseUrl, '/forgot-password/send-otp', { email: unknownEmail });
    assert.equal(unknown.status, 200);
    const unknownBody = await unknown.json();
    assert.equal(unknownBody.success, true);
    assert.equal(await OTP.countDocuments({ email: unknownEmail, purpose: 'forgot-password' }), 0);

    const sent = await postJson(baseUrl, '/forgot-password/send-otp', { email: recoveryEmail });
    assert.equal(sent.status, 200);
    assert.deepEqual(await sent.json(), unknownBody);

    const invalidKnownOtp = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email: recoveryEmail,
      otp: '000000',
      newPassword: 'NewPassword123!',
    });
    const missingUnknownOtp = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email: unknownEmail,
      otp: '000000',
      newPassword: 'NewPassword123!',
    });
    assert.equal(invalidKnownOtp.status, 400);
    assert.equal(missingUnknownOtp.status, 400);
    assert.deepEqual(await invalidKnownOtp.json(), await missingUnknownOtp.json());

    const otp = readOtp(sentOptions);
    const otpDoc = await OTP.findOne({ email: recoveryEmail, purpose: 'forgot-password' });
    assert.ok(otpDoc);
    assert.notEqual(otpDoc.otp, otp);
    assert.equal(await bcrypt.compare(otp, otpDoc.otp), true);

    const reset = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email: recoveryEmail,
      otp,
      newPassword: 'NewPassword123!',
    });
    assert.equal(reset.status, 200);
    assert.equal((await reset.json()).success, true);

    const user = await User.findOne({ email: recoveryEmail }).select('+password');
    assert.equal(await user.comparePassword('NewPassword123!'), true);
    assert.equal(await user.comparePassword('Password123!'), false);
    assert.deepEqual(user.tokens, []);
    assert.equal(await OTP.countDocuments({ email: recoveryEmail, purpose: 'forgot-password' }), 0);

    const oldTokenMe = await fetch(`${baseUrl}/me`, {
      headers: { Authorization: `Bearer ${existingToken}` },
    });
    assert.equal(oldTokenMe.status, 401);

    const reused = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email: recoveryEmail,
      otp,
      newPassword: 'AnotherPassword123!',
    });
    assert.equal(reused.status, 400);
    assert.deepEqual(await reused.json(), {
      success: false,
      message: 'Invalid or expired password reset request.',
    });
  });
});

test('forgot password rejects invalid, expired, and exhausted OTPs', async (t) => {
  const sentOtps = [];
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentOtps.push(readOtp(options));
    return { messageId: 'mock-message' };
  });
  await createVerifiedUser(recoveryFailureEmails[0]);

  await withServer(async (baseUrl) => {
    const firstRequest = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: recoveryFailureEmails[0],
    });
    assert.equal(firstRequest.status, 200);

    const incorrect = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email: recoveryFailureEmails[0],
      otp: '000000',
      newPassword: 'ChangedPassword123!',
    });
    assert.equal(incorrect.status, 400);
    const incorrectBody = await incorrect.json();
    assert.equal((await OTP.findOne({
      email: recoveryFailureEmails[0],
      purpose: 'forgot-password',
    })).attempts, 1);

    for (let attempt = 1; attempt < 5; attempt += 1) {
      const response = await postJson(baseUrl, '/forgot-password/verify-otp', {
        email: recoveryFailureEmails[0],
        otp: '000000',
        newPassword: 'ChangedPassword123!',
      });
      assert.equal(response.status, 400);
    }

    const otpDoc = await OTP.findOne({
      email: recoveryFailureEmails[0],
      purpose: 'forgot-password',
    });
    assert.equal(otpDoc.attempts, 5);
    const exhausted = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email: recoveryFailureEmails[0],
      otp: sentOtps[0],
      newPassword: 'ChangedPassword123!',
    });
    assert.equal(exhausted.status, 400);
    assert.deepEqual(await exhausted.json(), incorrectBody);

    const resend = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: recoveryFailureEmails[0],
    });
    assert.equal(resend.status, 200);
    await OTP.updateOne(
      { email: recoveryFailureEmails[0], purpose: 'forgot-password' },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    const expired = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email: recoveryFailureEmails[0],
      otp: sentOtps[1],
      newPassword: 'ChangedPassword123!',
    });
    assert.equal(expired.status, 400);
    assert.deepEqual(await expired.json(), incorrectBody);

    const user = await User.findOne({ email: recoveryFailureEmails[0] }).select('+password');
    assert.equal(await user.comparePassword('Password123!'), true);
    assert.equal(await user.comparePassword('ChangedPassword123!'), false);
  });
});

test('expired password recovery cleanup preserves a claimed OTP', async (t) => {
  const email = recoveryFailureEmails[5];
  const claimToken = 'recovery-expired-claim-token';
  const createdAt = Date.now();
  await OTP.create({
    email,
    otp: await bcrypt.hash('123456', 10),
    purpose: 'forgot-password',
    expiresAt: new Date(createdAt + 60 * 60 * 1000),
    userData: { email, _processingToken: claimToken },
  });

  t.mock.timers.enable({
    apis: ['Date'],
    now: createdAt + 2 * 60 * 60 * 1000,
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email,
      otp: '123456',
      newPassword: 'ChangedPassword123!',
    });
    assert.equal(response.status, 400);
    const otpDoc = await OTP.findOne({ email, purpose: 'forgot-password' });
    assert.ok(otpDoc);
    assert.equal(otpDoc.userData._processingToken, claimToken);
  });
});

test('only a claimed OTP can be consumed after its expiration', async () => {
  const claimedEmail = recoveryFailureEmails[6];
  const unclaimedEmail = recoveryFailureEmails[7];
  const expiresAt = new Date(Date.now() + 60_000);
  const claimedDoc = await OTP.create({
    email: claimedEmail,
    otp: await bcrypt.hash('123456', 10),
    purpose: 'forgot-password',
    expiresAt,
    userData: { email: claimedEmail },
  });
  const claim = await claimOTP(claimedDoc);
  assert.ok(claim);

  await OTP.updateOne(
    { _id: claimedDoc._id, otp: claimedDoc.otp },
    { $set: { expiresAt: new Date(Date.now() - 1000) } }
  );
  const consumed = await consumeOTP(claim.otpDocument, claim.claimToken);
  assert.ok(consumed);
  assert.equal(await OTP.findById(claimedDoc._id), null);

  const unclaimedExpired = await OTP.create({
    email: unclaimedEmail,
    otp: await bcrypt.hash('654321', 10),
    purpose: 'forgot-password',
    expiresAt: new Date(Date.now() - 1000),
    userData: { email: unclaimedEmail },
  });
  const unclaimedConsume = await consumeOTP(unclaimedExpired, 'not-a-claim');
  assert.equal(unclaimedConsume, null);
  assert.ok(await OTP.findById(unclaimedExpired._id));
});

test('an in-flight recovery verification cannot affect a replacement OTP', async (t) => {
  const sentOtps = [];
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentOtps.push(readOtp(options));
    return { messageId: 'mock-message' };
  });
  await createVerifiedUser(recoveryFailureEmails[1]);

  let signalCompareStarted;
  const compareStarted = new Promise((resolve) => {
    signalCompareStarted = resolve;
  });
  let releaseCompare;
  const compareGate = new Promise((resolve) => {
    releaseCompare = resolve;
  });

  await withServer(async (baseUrl) => {
    const sent = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: recoveryFailureEmails[1],
    });
    assert.equal(sent.status, 200);
    const oldOtp = await OTP.findOne({
      email: recoveryFailureEmails[1],
      purpose: 'forgot-password',
    });
    const originalCompare = bcrypt.compare.bind(bcrypt);
    t.mock.method(bcrypt, 'compare', async (code, hash) => {
      if (hash === oldOtp.otp) {
        signalCompareStarted();
        await compareGate;
        return true;
      }
      return originalCompare(code, hash);
    });

    const staleReset = postJson(baseUrl, '/forgot-password/verify-otp', {
      email: recoveryFailureEmails[1],
      otp: sentOtps[0],
      newPassword: 'StalePassword123!',
    });
    await compareStarted;

    const resend = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: recoveryFailureEmails[1],
    });
    assert.equal(resend.status, 200);
    releaseCompare();

    const staleResponse = await staleReset;
    assert.notEqual(staleResponse.status, 200);
    const latestOtp = await OTP.findOne({
      email: recoveryFailureEmails[1],
      purpose: 'forgot-password',
    });
    assert.equal(latestOtp.attempts, 0);
    assert.equal(await bcrypt.compare(sentOtps[1], latestOtp.otp), true);

    const user = await User.findOne({ email: recoveryFailureEmails[1] }).select('+password');
    assert.equal(await user.comparePassword('Password123!'), true);

    const validReset = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email: recoveryFailureEmails[1],
      otp: sentOtps[1],
      newPassword: 'NewestPassword123!',
    });
    assert.equal(validReset.status, 200);
    assert.equal(await OTP.countDocuments({
      email: recoveryFailureEmails[1],
      purpose: 'forgot-password',
    }), 0);
  });
});

test('concurrent forgot-password verifications can reset the password only once', async (t) => {
  let sentOptions;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentOptions = options;
    return { messageId: 'mock-message' };
  });
  await createVerifiedUser(recoveryFailureEmails[2]);

  await withServer(async (baseUrl) => {
    const sent = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: recoveryFailureEmails[2],
    });
    assert.equal(sent.status, 200);
    const otp = readOtp(sentOptions);
    const results = await Promise.all([
      postJson(baseUrl, '/forgot-password/verify-otp', {
        email: recoveryFailureEmails[2],
        otp,
        newPassword: 'FirstResetPassword123!',
      }),
      postJson(baseUrl, '/forgot-password/verify-otp', {
        email: recoveryFailureEmails[2],
        otp,
        newPassword: 'SecondResetPassword123!',
      }),
    ]);

    assert.equal(results.filter((result) => result.status === 200).length, 1);
    const user = await User.findOne({ email: recoveryFailureEmails[2] }).select('+password');
    const firstPasswordWorks = await user.comparePassword('FirstResetPassword123!');
    const secondPasswordWorks = await user.comparePassword('SecondResetPassword123!');
    assert.notEqual(firstPasswordWorks, secondPasswordWorks);
    assert.equal(await OTP.countDocuments({
      email: recoveryFailureEmails[2],
      purpose: 'forgot-password',
    }), 0);
  });
});

test('failed email delivery cleanup does not delete a newer recovery OTP', async (t) => {
  const email = recoveryFailureEmails[3];
  await createVerifiedUser(email);
  await OTP.create({
    email,
    otp: await bcrypt.hash('123456', 10),
    purpose: 'forgot-password',
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    userData: { email },
  });
  const newerHash = await bcrypt.hash('654321', 10);

  t.mock.method(transporter, 'sendMail', async () => {
    const createdOtp = await OTP.findOne({ email, purpose: 'forgot-password' });
    await OTP.updateOne(
      { _id: createdOtp._id },
      { $set: { otp: newerHash } }
    );
    throw new Error('simulated mail failure');
  });

  await withServer(async (baseUrl) => {
    const unknown = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: unknownEmail,
    });
    const response = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), await unknown.json());
    const survivingOtp = await OTP.findOne({ email, purpose: 'forgot-password' });
    assert.ok(survivingOtp);
    assert.equal(survivingOtp.otp, newerHash);
    assert.equal(await bcrypt.compare('654321', survivingOtp.otp), true);
  });
});

test('failed email delivery deletes only the exact newly created unclaimed OTP', async (t) => {
  const email = recoveryFailureEmails[9];
  await createVerifiedUser(email);
  let createdOtp;
  let cleanupFilter;
  const originalDeleteOne = OTP.deleteOne.bind(OTP);

  t.mock.method(OTP, 'deleteOne', async (filter) => {
    cleanupFilter = filter;
    return originalDeleteOne(filter);
  });
  t.mock.method(transporter, 'sendMail', async () => {
    createdOtp = await OTP.findOne({ email, purpose: 'forgot-password' });
    throw new Error('simulated delivery failure');
  });

  await withServer(async (baseUrl) => {
    const unknown = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: unknownEmail,
    });
    const response = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), await unknown.json());
    assert.ok(createdOtp);
    assert.deepEqual(cleanupFilter, {
      _id: createdOtp._id,
      otp: createdOtp.otp,
      email,
      purpose: 'forgot-password',
      'userData._processingToken': { $exists: false },
    });
    assert.equal(await OTP.findById(createdOtp._id), null);
  });
});

test('failed email delivery cleanup preserves an OTP claimed during delivery', async (t) => {
  const email = recoveryFailureEmails[10];
  await createVerifiedUser(email);
  let claim;
  t.mock.method(transporter, 'sendMail', async () => {
    const createdOtp = await OTP.findOne({ email, purpose: 'forgot-password' });
    claim = await claimOTP(createdOtp);
    assert.ok(claim);
    throw new Error('simulated delivery failure');
  });

  await withServer(async (baseUrl) => {
    const unknown = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: unknownEmail,
    });
    const response = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), await unknown.json());

    const retainedOtp = await OTP.findOne({ email, purpose: 'forgot-password' });
    assert.ok(retainedOtp);
    assert.equal(retainedOtp._id.toString(), claim.otpDocument._id.toString());
    assert.equal(retainedOtp.userData._processingToken, claim.claimToken);
  });
});

test('OTP cleanup failure after delivery failure returns a generic response and logs safely', async (t) => {
  const email = recoveryFailureEmails[11];
  await createVerifiedUser(email);
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
  t.mock.method(transporter, 'sendMail', async () => {
    throw new Error('simulated delivery failure');
  });
  t.mock.method(OTP, 'deleteOne', async () => {
    throw new Error('cleanup error containing sensitive data');
  });

  await withServer(async (baseUrl) => {
    const unknown = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: unknownEmail,
    });
    const response = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), await unknown.json());
    assert.ok(await OTP.findOne({ email, purpose: 'forgot-password' }));
    assert.ok(logs.some((entry) => entry.includes(
      'Password recovery OTP cleanup after delivery failure failed.'
    )));
    assert.equal(logs.some((entry) => entry.includes('sensitive data')), false);
    assert.equal(logs.some((entry) => entry.includes(email)), false);
  });
});

test('known account OTP hashing failures return the unknown-account response', async (t) => {
  const email = recoveryFailureEmails[12];
  await createVerifiedUser(email);
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
  t.mock.method(bcrypt, 'hash', async () => {
    throw new Error('hash failure containing sensitive data');
  });

  await withServer(async (baseUrl) => {
    const unknown = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: unknownEmail,
    });
    const response = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), await unknown.json());
    assert.ok(logs.some((entry) => entry.includes(
      'Password recovery OTP generation or hashing failed.'
    )));
    assert.equal(logs.some((entry) => entry.includes('sensitive data')), false);
  });
});

test('known account OTP upsert failures return the unknown-account response', async (t) => {
  const email = recoveryFailureEmails[13];
  await createVerifiedUser(email);
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
  t.mock.method(OTP, 'findOneAndUpdate', async () => {
    throw new Error('upsert failure containing sensitive data');
  });

  await withServer(async (baseUrl) => {
    const unknown = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: unknownEmail,
    });
    const response = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), await unknown.json());
    assert.ok(logs.some((entry) => entry.includes(
      'Password recovery OTP persistence failed.'
    )));
    assert.equal(logs.some((entry) => entry.includes('sensitive data')), false);
  });
});

test('password recovery account lookup failures are logged internally and return a generic server error', async (t) => {
  const email = recoveryFailureEmails[14];
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
  t.mock.method(User, 'findOne', async () => {
    throw new Error('lookup failure containing sensitive data');
  });

  await withServer(async (baseUrl) => {
    const response = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      success: false,
      message: 'Something went wrong. Please try again.',
    });
    assert.ok(logs.some((entry) => entry.includes(
      'Password recovery account lookup failed.'
    )));
    assert.equal(logs.some((entry) => entry.includes('sensitive data')), false);
  });
});

test('failed password persistence releases the OTP and leaves the old password unchanged', async (t) => {
  const email = recoveryFailureEmails[4];
  await createVerifiedUser(email);
  let sentOptions;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentOptions = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const sent = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(sent.status, 200);
    const otp = readOtp(sentOptions);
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

    const failedResetPromise = postJson(baseUrl, '/forgot-password/verify-otp', {
      email,
      otp,
      newPassword: 'FailedResetPassword123!',
    });
    await saveStarted;
    const unknown = await postJson(baseUrl, '/forgot-password/send-otp', {
      email: unknownEmail,
    });
    const resend = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(resend.status, 200);
    assert.deepEqual(await resend.json(), await unknown.json());
    releaseSave();

    const failedReset = await failedResetPromise;
    assert.equal(failedReset.status, 500);

    const otpDoc = await OTP.findOne({ email, purpose: 'forgot-password' });
    assert.ok(otpDoc);
    assert.equal(otpDoc.userData._processingToken, undefined);
    assert.equal(await bcrypt.compare(otp, otpDoc.otp), true);
    const user = await User.findOne({ email }).select('+password');
    assert.equal(await user.comparePassword('Password123!'), true);
    assert.equal(await user.comparePassword('FailedResetPassword123!'), false);
  });
});

test('password recovery reports post-save OTP finalization failure as partial completion', async (t) => {
  const email = recoveryFailureEmails[8];
  await createVerifiedUser(email);
  let sentOptions;
  t.mock.method(transporter, 'sendMail', async (options) => {
    sentOptions = options;
    return { messageId: 'mock-message' };
  });

  await withServer(async (baseUrl) => {
    const sent = await postJson(baseUrl, '/forgot-password/send-otp', { email });
    assert.equal(sent.status, 200);
    const otp = readOtp(sentOptions);
    t.mock.method(OTP, 'findOneAndDelete', async () => null);

    const reset = await postJson(baseUrl, '/forgot-password/verify-otp', {
      email,
      otp,
      newPassword: 'UpdatedPassword123!',
    });
    assert.equal(reset.status, 500);
    assert.match((await reset.json()).message, /Password was updated/);
    const user = await User.findOne({ email }).select('+password');
    assert.equal(await user.comparePassword('UpdatedPassword123!'), true);
    const otpDoc = await OTP.findOne({ email, purpose: 'forgot-password' });
    assert.ok(otpDoc);
    assert.equal(typeof otpDoc.userData._processingToken, 'string');
  });
});

test('change password validates current credentials and supports subsequent login', async (t) => {
  t.mock.method(transporter, 'sendMail', async () => ({ messageId: 'mock-message' }));
  await User.create({
    username: 'Change Password Test',
    email: changeEmail,
    password: 'Password123!',
    isVerified: true,
  });

  await withServer(async (baseUrl) => {
    const login = await postJson(baseUrl, '/login', {
      email: changeEmail,
      password: 'Password123!',
    });
    assert.equal(login.status, 200);
    const token = (await login.json()).data.accessToken;

    const missingAuth = await postJson(baseUrl, '/change-password', {
      currentPassword: 'Password123!',
      newPassword: 'ChangedPassword123!',
    });
    assert.equal(missingAuth.status, 401);

    const wrong = await postJson(baseUrl, '/change-password', {
      currentPassword: 'WrongPassword123!',
      newPassword: 'ChangedPassword123!',
    }, token);
    assert.equal(wrong.status, 401);

    const invalid = await postJson(baseUrl, '/change-password', {
      currentPassword: 'Password123!',
      newPassword: 'weak',
    }, token);
    assert.equal(invalid.status, 422);

    const changed = await postJson(baseUrl, '/change-password', {
      currentPassword: 'Password123!',
      newPassword: 'ChangedPassword123!',
    }, token);
    assert.equal(changed.status, 200);
    assert.equal((await changed.json()).success, true);

    const oldTokenMe = await fetch(`${baseUrl}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(oldTokenMe.status, 401);
    const revokedUser = await User.findOne({ email: changeEmail });
    assert.deepEqual(revokedUser.tokens, []);

    const oldLogin = await postJson(baseUrl, '/login', {
      email: changeEmail,
      password: 'Password123!',
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await postJson(baseUrl, '/login', {
      email: changeEmail,
      password: 'ChangedPassword123!',
    });
    assert.equal(newLogin.status, 200);

    const user = await User.findOne({ email: changeEmail }).select('+password');
    assert.equal(await user.comparePassword('ChangedPassword123!'), true);
  });
});
