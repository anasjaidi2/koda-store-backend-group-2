import bcrypt from "bcryptjs";
import crypto from "crypto";

import User from '../models/User.model.js';
import OTP from '../models/OTP.model.js';

import { loginSchema, registerSchema, verifyOTPSchema} from '../validation/auth.validator.js';
import { sendEmail } from '../utils/sendEmail.js';

// getMe ===================================
export const getMe = (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user } });
};

// login ===================================
export const login = async (req, res, next) => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(422).json({
        error: { code: 'VALIDATION_ERROR', message: 'Please provide a valid email and password' }
      });
    }

    const user = await User.findOne({ email: value.email }).select('+password');
    if (!user || !(await user.comparePassword(value.password))) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
      });
    }

    if (!user.isVerified) {
      return res.status(401).json({
        error: { code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your email before logging in' }
      });
    }

    const token = await user.generateToken();
    // Keep the legacy top-level token for existing callers while using the shared contract.
    return res.status(200).json({
      success: true,
      token,
      data: { user, accessToken: token }
    });
  } catch (error) {
    return next(error);
  }
};

// logout ===================================
export const logout = async (req, res, next) => {
  try {
    req.user.tokens = req.user.tokens.filter((token) => token !== req.token);
    await req.user.save();
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    return next(error);
  }
};

// logoutAll ===================================
export const logoutAll = async (req, res, next) => {
  try {
    req.user.tokens = [];
    await req.user.save();
    return res.status(200).json({ success: true, message: 'Logged out from all devices successfully' });
  } catch (error) {
    return next(error);
  }
};

// deleteAccount ===================================
export const deleteAccount = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'Unable to find user' });
    }
    res.status(200).json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    console.log("DELETE ACCOUNT ERROR DETAILS: ", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// sendRegisterOtp ===================================
export const sendRegisterOtp = async (req, res) => {
  try {
    // Validate
    const { error, value } = registerSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      return res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: error.details.map((item) => item.message),
      });
    }

    const { username, email, password, phone } = value;
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already exists.",
      });
    }
    const hashedPassword = await bcrypt.hash(password, 10);

    // OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const hashedOtp = await bcrypt.hash(otp, 10);
    const otpDocument = await OTP.create({
      email,
      otp: hashedOtp,
      purpose: "register",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      userData: {
        username,
        email,
        password: hashedPassword,
        phone,
      },
    });
    try {
      await sendEmail(
        email,
        "Verify Your Account",
        `
          <div>
            <h2>Welcome ${username}!</h2>
            <p>Your verification code is:</p>
            <h1>${otp}</h1>
            <p>This code expires in 10 minutes.</p>
          </div>
        `
      );
    } catch (error) {
      await OTP.deleteOne({ _id: otpDocument._id, purpose: 'register' });
      throw error;
    }
    await OTP.deleteMany({
      email,
      purpose: "register",
      _id: { $ne: otpDocument._id },
    });

    return res.status(200).json({
      success: true,
      message: "OTP sent successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// verifyOTP ===================================
export const verifyOTP = async (req, res) => {
  try {
    // Validate
    const { error, value } = verifyOTPSchema.validate(req.body);
    if (error) {
      return res.status(422).json({
        success: false,
        message: "Invalid email or OTP format.",
      });
    }

    const { email, otp } = value;
    const otpDocument = await OTP.findOne({
      email,
      purpose: "register",
    });
    if (!otpDocument) {
      return res.status(404).json({
        success: false,
        message: "OTP not found or already used.",
      });
    }

    // Checks
    if (otpDocument.expiresAt <= new Date()) {
      await OTP.deleteOne({ _id: otpDocument._id, purpose: 'register' });
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      });
    }

    if (otpDocument.attempts >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please request a new OTP.",
      });
    }

    if (!otpDocument.userData) {
      return res.status(400).json({
        success: false,
        message: "Registration data not found.",
      });
    }

    const isOtpHash = /^\$2[aby]\$\d{2}\$/.test(otpDocument.otp);
    const isValidOtp = isOtpHash && await bcrypt.compare(otp, otpDocument.otp);
    if (!isValidOtp) {
      const updatedOtp = await OTP.findOneAndUpdate(
        {
          _id: otpDocument._id,
          email,
          purpose: 'register',
          expiresAt: { $gt: new Date() },
          attempts: { $lt: 5 },
        },
        { $inc: { attempts: 1 } },
        { new: true }
      );

      if (!updatedOtp) {
        const currentOtp = await OTP.findOne({
          _id: otpDocument._id,
          email,
          purpose: 'register',
        });
        if (!currentOtp || currentOtp.expiresAt <= new Date()) {
          return res.status(404).json({
            success: false,
            message: "OTP not found or already used.",
          });
        }
        return res.status(429).json({
          success: false,
          message: "Too many attempts. Please request a new OTP.",
        });
      }

      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
        remainingAttempts: 5 - updatedOtp.attempts,
      });
    }

    const consumedOtp = await OTP.findOneAndDelete({
      _id: otpDocument._id,
      email,
      purpose: 'register',
      expiresAt: { $gt: new Date() },
      attempts: { $lt: 5 },
    });
    if (!consumedOtp) {
      const currentOtp = await OTP.findOne({
        _id: otpDocument._id,
        email,
        purpose: 'register',
      });
      if (!currentOtp || currentOtp.expiresAt <= new Date()) {
        return res.status(404).json({
          success: false,
          message: "OTP not found or already used.",
        });
      }
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please request a new OTP.",
      });
    }

    // Create user
    const user = new User(consumedOtp.userData);
    user.$locals.passwordAlreadyHashed = true;
    user.isVerified = true;
    await user.save();

    return res.status(201).json({
      success: true,
      message: "Account verified and created successfully.",
      data: {
        user,
      },
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already exists.",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};