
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
        next(error);
    }
};

module.exports = { login };
