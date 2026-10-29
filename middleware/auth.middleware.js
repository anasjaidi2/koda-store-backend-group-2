import jwt from "jsonwebtoken"
import User from "../models/User.model.js"

export const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization').replace('Bearer ','')
    const decode = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findOne(
      {
        _id: decode._id,
        role: decode.role,
        tokens: token
      }
    )
    if (!user) {
      throw new Error()
    }
    req.user = user
    req.token = token
    return next()
  } catch (error) {
    return res.status(401).send({error:'Please authenticate'})
  }
}

export const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ error: 'Access denied. Admins only.' });
};
