
const Joi = require('joi');
const User = require('../models/User.model');

const loginSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),
    password: Joi.string().required()
});

const login = async (req, res, next) => {
    try {
        const { error, value } = loginSchema.validate(req.body);

        if (error) {
            return res.status(422).json({
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Please provide a valid email and password'
                }
            });
        }

        const user = await User.findOne({ email: value.email })
            .select('+password');

        if (!user || !(await user.comparePassword(value.password))) {
            return res.status(401).json({
                error: {
                    code: 'INVALID_CREDENTIALS',
                    message: 'Invalid email or password'
                }
            });
        }

        const token = await user.generateToken();

        return res.status(200).json({
            success: true,
            token,
            data: {
                user: {
                    id: user._id,
                    username: user.username,
                    email: user.email,
                    role: user.role
                },
                accessToken: token
            }
        });
    } catch (error) {
        return next(error);
    }
};

const getMe = (req, res) => {
    const user = req.user;

    return res.status(200).json({
        success: true,
        data: {
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                phone: user.phone || null,
                avatar: user.avatar || null
            }
        }
    });
};

const logout = async (req, res, next) => {
    try {
        req.user.tokens = req.user.tokens.filter(
            token => token !== req.token
        );

        await req.user.save();

        return res.status(200).json({
            success: true,
            message: 'Logged out successfully'
        });
    } catch (error) {
        return next(error);
    }
};

const logoutAll = async (req, res, next) => {
    try {
        req.user.tokens = [];
        await req.user.save();

        return res.status(200).json({
            success: true,
            message: 'Logged out from all devices successfully'
        });
    } catch (error) {
        return next(error);
    }
};

const deleteAccount = async (req, res, next) => {
    try {
        const user = await User.findByIdAndDelete(req.user._id);

        if (!user) {
            return res.status(404).json({
                error: 'Unable to find user'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Account deleted successfully'
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    login,
    getMe,
    logout,
    logoutAll,
    deleteAccount
};
