
const jwt = require('jsonwebtoken');
const User = require('../models/User.model');

const unauthorized = (res) => {
    return res.status(401).json({
        error: {
            code: 'UNAUTHORIZED',
            message: 'Please authenticate'
        }
    });
};

const auth = async (req, res, next) => {
    const match = /^Bearer\s+(\S+)$/i.exec(
        req.get('Authorization') || ''
    );

    if (!match) return unauthorized(res);

    try {
        const token = match[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ['HS256'] }
        );

        const user = await User.findOne({
            _id: decoded._id,
            role: decoded.role,
            tokens: token
        });

        if (!user) return unauthorized(res);

        req.user = user;
        req.token = token;

        return next();
    } catch {
        return unauthorized(res);
    }
};

module.exports = { auth };
