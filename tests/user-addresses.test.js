
const test = require('node:test');
const assert = require('node:assert/strict');

const User = require('../models/User.model');
const controller = require('../controllers/user.controller');

const createResponse = () => ({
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
});

test('Address lookup is restricted to authenticated user', async () => {
    const originalFindById = User.findById;

    try {
        User.findById = async (id) => {
            assert.equal(id, 'user-1');

            return {
                _id: 'user-1',
                addresses: {
                    id: () => null
                }
            };
        };

        const req = {
            user: { _id: 'user-1' },
            params: {
                addressId: '507f1f77bcf86cd799439011'
            }
        };

        const res = createResponse();

        await controller.updateAddress(req, res, assert.fail);

        assert.equal(res.statusCode, 404);
        assert.equal(
            res.body.error.code,
            'ADDRESS_NOT_FOUND'
        );
    } finally {
        User.findById = originalFindById;
    }
});

test('Address update rejects invalid fields', async () => {
    const req = {
        user: { _id: 'user-1' },
        params: { addressId: '507f1f77bcf86cd799439011' },
        body: { userId: 'user-2' }
    };

    const res = createResponse();

    await controller.updateAddress(req, res, assert.fail);

    assert.equal(res.statusCode, 400);
});
