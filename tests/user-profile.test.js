
const test = require('node:test');
const assert = require('node:assert/strict');

const User = require('../models/User.model');
const controller = require('../controllers/user.controller');

const createResponse = () => {
    const res = {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(data) {
            this.body = data;
            return this;
        }
    };
    return res;
};

test('Profile endpoints use the authenticated user', async () => {
    const originalFindById = User.findById;

    try {
        const fakeUser = {
            _id: 'user-1',
            username: 'Aya',
            email: 'aya@example.com',
            role: 'customer',
            phone: '01000000000',
            avatar: null,
            addresses: [],
            save: async () => {}
        };

        User.findById = async (id) => {
            assert.equal(id, 'user-1');
            return fakeUser;
        };

        const req = { user: { _id: 'user-1' } };
        const res = createResponse();

        await controller.getProfile(req, res, assert.fail);

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.data.username, 'Aya');
    } finally {
        User.findById = originalFindById;
    }
});

test('Profile update rejects protected fields', async () => {
    const req = {
        user: { _id: 'user-1' },
        body: { role: 'admin' }
    };

    const res = createResponse();

    await controller.updateProfile(req, res, assert.fail);

    assert.equal(res.statusCode, 400);
});
