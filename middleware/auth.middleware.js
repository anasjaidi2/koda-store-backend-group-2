import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';

const unauthenticated = (res) => res.status(401).json({
  error: { code: 'UNAUTHENTICATED', message: 'Please authenticate' }
});

export const auth = async (req, res, next) => {
  const match = req.get('Authorization')?.match(/^Bearer\s+(\S+)$/i);
  if (!match) return unauthenticated(res);

  const token = match[1];
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded._id !== 'string' || !/^[a-f\d]{24}$/i.test(decoded._id)) {
      return unauthenticated(res);
    }
  } catch {
    return unauthenticated(res);
  }

  try {
    // Retain the lecture's stored-token check for logout/revocation. Always
    // authorize using the current database role, not a stale token role.
    const user = await User.findOne({ _id: decoded._id, tokens: token });
    if (!user) return unauthenticated(res);
    req.user = user;
    req.token = token;
    return next();
  } catch (error) {
    return next(error);
  }
};

// Training terminology; keep auth available for existing feature imports.
export const protect = auth;

export const adminOnly = (req, res, next) => {
  if (!req.user) return unauthenticated(res);
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied. Admins only.' } });
};

