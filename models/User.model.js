
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const addressSchema = require('./Address.model');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema(
    {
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
            match: [
                /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
                'Please fill a valid email address'
            ]
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
            select: false,
            minlength: 8,
            match: [
                /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])/,
                'Password must include uppercase, lowercase, numbers and special characters'
            ]
        },
        phone: {
            type: String,
            trim: true
        },
        avatar: {
            type: String,
            trim: true,
            default: null
        },
        addresses: {
            type: [addressSchema],
            default: []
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
        tokens: {
            type: [String],
            default: []
        },
        resetPasswordToken: String,
        resetPasswordExpire: Date
    },
    { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function () {
    if (!this.isModified('password')) return;

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Compare password
userSchema.methods.comparePassword = async function (enteredPassword) {
    return bcrypt.compare(enteredPassword, this.password);
};

// Generate JWT
userSchema.methods.generateToken = async function () {
    const token = jwt.sign(
        {
            _id: this._id.toString(),
            role: this.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRE || '7d',
            algorithm: 'HS256'
        }
    );

    this.tokens.push(token);
    await this.save();

    return token;
};

// Hide private data from JSON responses
userSchema.methods.toJSON = function () {
    const user = this.toObject();

    delete user.password;
    delete user.tokens;
    delete user.resetPasswordToken;
    delete user.resetPasswordExpire;

    return user;
};

module.exports = mongoose.model('User', userSchema);
