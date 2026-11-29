
const mongoose = require('mongoose');
const User = require('../models/User.model');

const sendError = (res, status, code, message) => {
    return res.status(status).json({
        error: { code, message }
    });
};

const getProfileData = (user) => ({
    id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    phone: user.phone || null,
    avatarUrl: user.avatar || null
});

// Get profile
const getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);

        if (!user) {
            return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
        }

        return res.status(200).json({ data: getProfileData(user) });
    } catch (error) {
        next(error);
    }
};

// Update profile
const updateProfile = async (req, res, next) => {
    try {
        const allowedFields = ['username', 'phone', 'avatarUrl'];
        const updates = Object.keys(req.body || {});

        if (
            !updates.length ||
            !updates.every(field => allowedFields.includes(field))
        ) {
            return sendError(res, 400, 'INVALID_PROFILE_FIELDS', 'Invalid profile fields');
        }

        if (updates.some(field =>
            typeof req.body[field] !== 'string' ||
            !req.body[field].trim()
        )) {
            return sendError(res, 400, 'VALIDATION_ERROR', 'Profile fields must be non-empty strings');
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
        }

        updates.forEach(field => {
            user[field === 'avatarUrl' ? 'avatar' : field] =
                req.body[field].trim();
        });

        await user.save();

        return res.status(200).json({ data: getProfileData(user) });
    } catch (error) {
        next(error);
    }
};

// Get addresses
const getAddresses = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('addresses');

        if (!user) {
            return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
        }

        return res.status(200).json({ data: user.addresses });
    } catch (error) {
        next(error);
    }
};

// Add address
const addAddress = async (req, res, next) => {
    try {
        const { country, city, street, building, postalCode } = req.body || {};

        if (
            ![country, city, street].every(value =>
                typeof value === 'string' && value.trim()
            )
        ) {
            return sendError(res, 400, 'VALIDATION_ERROR', 'Country, city and street are required');
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
        }

        user.addresses.push({
            country: country.trim(),
            city: city.trim(),
            street: street.trim(),
            building,
            postalCode
        });

        await user.save();

        return res.status(201).json({
            data: user.addresses[user.addresses.length - 1]
        });
    } catch (error) {
        next(error);
    }
};

// Update address
const updateAddress = async (req, res, next) => {
    try {
        const allowedFields = ['country', 'city', 'street', 'building', 'postalCode'];
        const updates = Object.keys(req.body || {});

        if (
            !updates.length ||
            !updates.every(field => allowedFields.includes(field))
        ) {
            return sendError(res, 400, 'INVALID_ADDRESS_FIELDS', 'Invalid address fields');
        }

        if (updates.some(field =>
            typeof req.body[field] !== 'string' ||
            !req.body[field].trim()
        )) {
            return sendError(res, 400, 'VALIDATION_ERROR', 'Address fields must be non-empty strings');
        }

        if (!mongoose.isValidObjectId(req.params.addressId)) {
            return sendError(res, 400, 'INVALID_ADDRESS_ID', 'Invalid address ID');
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
        }

        const address = user.addresses.id(req.params.addressId);

        if (!address) {
            return sendError(res, 404, 'ADDRESS_NOT_FOUND', 'Address not found');
        }

        updates.forEach(field => {
            address[field] = req.body[field].trim();
        });

        await user.save();

        return res.status(200).json({ data: address });
    } catch (error) {
        next(error);
    }
};

// Delete address
const deleteAddress = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.addressId)) {
            return sendError(res, 400, 'INVALID_ADDRESS_ID', 'Invalid address ID');
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
        }

        const address = user.addresses.id(req.params.addressId);

        if (!address) {
            return sendError(res, 404, 'ADDRESS_NOT_FOUND', 'Address not found');
        }

        address.deleteOne();
        await user.save();

        return res.status(200).json({
            message: 'Address deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getProfile,
    updateProfile,
    getAddresses,
    addAddress,
    updateAddress,
    deleteAddress
};
