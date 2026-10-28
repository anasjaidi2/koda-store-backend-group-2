import jwt from "jsonwebtoken"
import User from "../models/User.model"

const auth = async (req, res, next) => {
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
    next()
  } catch (error) {
    res.status(401).send({error:'Please authenticate'})
  }
}

export default auth