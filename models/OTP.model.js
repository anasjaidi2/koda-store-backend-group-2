import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
    },
    otp: {
        type: String,
        required: true
    },
    purpose: {
        type: String,
        required: true,
        enum: ['register', 'forgot-password', 'verify-email'],
        default: 'register'
    },
    attempts: {
        type: Number,
        default: 0,
        max: 5
    },
    userData : {
      type: Object,
      default: null
    },
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: 0 }
    }
}, {
    timestamps: true
});

otpSchema.index({ email: 1, purpose: 1 }, { unique: true });

export default mongoose.model('OTP', otpSchema);