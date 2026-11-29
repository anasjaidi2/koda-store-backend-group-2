
const express = require('express');
const router = express.Router();

const { auth } = require('../middleware/auth.middleware');

const {
    getProfile,
    updateProfile,
    getAddresses,
    addAddress,
    updateAddress,
    deleteAddress
} = require('../controllers/user.controller');

router.use(auth);

router.get('/me', getProfile);
router.patch('/me', updateProfile);

router.get('/me/addresses', getAddresses);
router.post('/me/addresses', addAddress);
router.patch('/me/addresses/:addressId', updateAddress);
router.delete('/me/addresses/:addressId', deleteAddress);

module.exports = router;
