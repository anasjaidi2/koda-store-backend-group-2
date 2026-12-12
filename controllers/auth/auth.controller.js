import User from '../../models/User.model.js';
import { loginSchema, changePasswordSchema } from '../../validation/auth.validator.js';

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
        success: false,
        message: 'Please provide a valid email and password.'
      });
    }

    const user = await User.findOne({ email: value.email }).select('+password');
    if (!user || !(await user.comparePassword(value.password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    if (!user.isVerified) {
      return res.status(401).json({
        success: false,
        message: 'Please verify your email before logging in.'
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
      return res.status(404).json({
        success: false,
        message: 'Unable to find user.'
      });
    }
    res.status(200).json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Unable to delete account.'
    });
  }
};

// changePassword ===================================
export const changePassword = async (req, res) => {
  try {
    const { error, value } = changePasswordSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      return res.status(422).json({
        success: false,
        message: 'Invalid password data.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (!(await user.comparePassword(value.currentPassword))) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = value.newPassword;
    user.tokens = [];
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Password changed successfully.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to change password.',
    });
  }
};
