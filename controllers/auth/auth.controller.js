import bcrypt from "bcryptjs";
import crypto from "crypto";

import User from '../../models/User.model.js';
import OTP from '../../models/OTP.model.js';

import { loginSchema, registerSchema, verifyOTPSchema} from '../../validation/auth.validator.js';
import { sendEmail } from '../../utils/sendEmail.js';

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

    // if (!user.isVerified) {
    //   return res.status(401).json({
    //     error: { code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your email before logging in' }
    //   });
    // }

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
