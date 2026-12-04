import OTP from "../../models/OTP.model.js";
import User from "../../models/User.model.js";
import bcrypt from "bcryptjs";

import { registerSchema, verifyOTPSchema } from "../../validation/auth.validator.js";
import { sendEmail } from "../../utils/sendEmail.js";

import { serializeOtpRequest } from "../../helpers/auth/otpQueue.js";

import {
  generateOTP,
  hashOTP,
  upsertOTP,
  compareOTP,
  incrementOTPAttempts,
  consumeOTP,
  MAX_OTP_ATTEMPTS,
} from "../../helpers/auth/otp.js";


//* sendRegisterOtp ===================================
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

    return await serializeOtpRequest(email, "register", async () => {
      // Check existing user
      const existingUser = await User.findOne({ email });

      if (existingUser?.isVerified) {
        return res.status(409).json({
          success: false,
          message: "Email already exists.",
        });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Generate OTP
      const otp = generateOTP();
      const hashedOtp = await hashOTP(otp);

      // Send before replacing the stored code so a failed delivery leaves the prior OTP usable.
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

      await upsertOTP({
        email,
        hashedOtp,
        purpose: "register",
        userData: {
          username,
          email,
          password: hashedPassword,
          phone,
        },
      });

      return res.status(200).json({
        success: true,
        message: "OTP sent successfully.",
      });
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


//* verifyOTP ===================================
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

    // Find OTP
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

    // Check expiration
    if (otpDocument.expiresAt <= new Date()) {
      await OTP.deleteOne({
        _id: otpDocument._id,
        purpose: "register",
      });

      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      });
    }

    // Check attempts
    if (otpDocument.attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please request a new OTP.",
      });
    }

    // Check registration data
    if (!otpDocument.userData) {
      return res.status(400).json({
        success: false,
        message: "Registration data not found.",
      });
    }

    // Compare OTP
    const isOtpHash = /^\$2[aby]\$\d{2}\$/.test(otpDocument.otp);

    const isValidOtp =
      isOtpHash && await compareOTP(otp, otpDocument.otp);

    if (!isValidOtp) {

      // Increment attempts
      const updatedOtp = await incrementOTPAttempts(otpDocument);

      if (!updatedOtp) {
        const currentOtp = await OTP.findById(otpDocument._id);

        if (!currentOtp) {
          return res.status(404).json({
            success: false,
            message: "OTP not found or already used.",
          });
        }

        if (currentOtp.expiresAt <= new Date()) {
          return res.status(400).json({
            success: false,
            message: "OTP has expired. Please request a new one.",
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
        remainingAttempts: MAX_OTP_ATTEMPTS - updatedOtp.attempts,
      });
    }

    // Consume OTP
    const consumedOtp = await consumeOTP(otpDocument);

    if (!consumedOtp) {
      const currentOtp = await OTP.findById(otpDocument._id);

      if (!currentOtp) {
        return res.status(404).json({
          success: false,
          message: "OTP not found or already used.",
        });
      }

      if (currentOtp.expiresAt <= new Date()) {
        return res.status(400).json({
          success: false,
          message: "OTP has expired. Please request a new one.",
        });
      }

      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please request a new OTP.",
      });
    }

    // Verify an existing unverified account instead of creating a duplicate.
    let user = await User.findOne({ email });

    if (user?.isVerified) {
      return res.status(409).json({
        success: false,
        message: "Email already exists.",
      });
    }

    if (user) {
      user.isVerified = true;
      await user.save();
    } else {
      user = new User(consumedOtp.userData);
      user.$locals.passwordAlreadyHashed = true;
      user.isVerified = true;
      await user.save();
    }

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