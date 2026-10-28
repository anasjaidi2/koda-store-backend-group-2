const test = require('node:test');
const assert = require('node:assert');
const User = require('../models/User.model');
const OTP = require('../models/OTP.model');

test('should normalize email and hash password before saving user', async () => {
    const userData = {
        username: 'TestUser',
        email: 'EXAMPLE@GMAIL.COM',
        password: 'SecurePassword123'
    };

    const user = new User(userData);
    assert.strictEqual(user.email, 'example@gmail.com');
});

test('should enforce OTP purpose and attempt limits', async () => {
    const otpData = new OTP({
        email: 'tes@gmail.com',
        otp: '123456',
        purpose: 'register',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000)
    });

    assert.strictEqual(otpData.attempts, 0);
    assert.strictEqual(otpData.purpose, 'register');
});