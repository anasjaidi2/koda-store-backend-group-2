import mongoose from "mongoose"
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken"

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, 'Username is required'],
        trim: true,
        minlength: 1,
        maxlength: 120
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please fill a valid email address']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        select: false,
        minlength: 8,
        match: [/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#\$%\^&\*])/, "Password must include uppercase , lowercase , numbers , speacial characters"]
    },
    phone: {
        type: String,
        trim: true
    },
    avatar: {
        type: String,
        default: ''
    },
    role: {
        type: String,
        enum: ['customer', 'admin'],
        default: 'customer'
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    addresses: [{
        street: { type: String, trim: true },
        city: { type: String, trim: true },
        state: { type: String, trim: true },
        postalCode: { type: String, trim: true },
        country: { type: String, trim: true },
        isDefault: { type: Boolean, default: false }
    }],
    tokens : [
      {
        type: String,
        trim: true
      }
    ],
    resetPasswordToken: String,
    resetPasswordExpire: Date
}, { timestamps: true });

//Pre-save hook
userSchema.pre('save', async function (next) {
    if (!this.isModified('password') || this.$locals.passwordAlreadyHashed) {
        return next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

//Instance method
userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// token
userSchema.methods.generateToken = async function () {
  const user = this;
  const token = jwt.sign(
    { _id: user._id, role: user.role }, 
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
  user.tokens.push(token);

  await user.save();
  return token;
};

// hide privet data
userSchema.methods.toJSON = function () {
  const user = this.toObject()

  delete user.password
  delete user.tokens
  delete user.resetPasswordToken
  delete user.resetPasswordExpire

  return user;
}

const User = mongoose.model('User', userSchema);
export default User;