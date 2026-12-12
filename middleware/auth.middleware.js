import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';

const unauthorized = (res) => res.status(401).json({
  success: false,
  message: 'Please authenticate.',
  error: { code: 'UNAUTHORIZED', message: 'Please authenticate' }
});

export const auth = async (req, res, next) => {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') || '');
  if (!match) return unauthorized(res);

  try {
    const token = match[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const user = await User.findOne({ _id: decoded._id, role: decoded.role, tokens: token });
    if (!user || !user.isVerified) return unauthorized(res);

    req.user = user;
    req.token = token;
    return next();
  } catch {
    return unauthorized(res);
  }
};

export const adminOnly = (req, res, next) => {
  if (!req.user) return unauthorized(res);
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admins only.',
      error: { code: 'FORBIDDEN', message: 'Access denied. Admins only.' }
    });
  }
  return next();
};
