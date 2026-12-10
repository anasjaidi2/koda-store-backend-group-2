import OTP from "../../models/OTP.model.js";
import User from "../../models/User.model.js";
import bcrypt from "bcryptjs";

import { registerSchema, verifyRegistrationOTPSchema } from "../../validation/auth.validator.js";
import { sendEmail } from "../../utils/sendEmail.js";

import { serializeOtpRequest } from "../../helpers/auth/otpQueue.js";

import {
  generateOTP,
  hashOTP,
  upsertOTP,
  compareOTP,
  claimOTP,
  releaseOTPClaim,
  incrementOTPAttempts,
  finalizeOTPClaim,
  checkCurrentOtp,
  MAX_OTP_ATTEMPTS,
} from "../../helpers/auth/otp.js";

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
})[character]);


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
      });
    }

    const { username, email, password, phone } = value;

    return await serializeOtpRequest(email, "register", async () => {
      const existingUser = await User.findOne({ email });
      if (existingUser?.isVerified) {
        return res.status(409).json({
          success: false,
          message: "Email already exists.",
        });
      }
      const hashedPassword = await bcrypt.hash(password, 10);

      const otp = generateOTP();
      const hashedOtp = await hashOTP(otp);
      const otpDocument = await upsertOTP({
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
      try {
        await sendEmail(
          email,
          "Verify Your Account",
          `
            <div>
              <h2>Welcome ${escapeHtml(username)}!</h2>
              <p>Your verification code is:</p>
              <h1>${otp}</h1>
              <p>This code expires in 10 minutes.</p>
            </div>
          `
        );
      } catch (error) {
        await OTP.deleteOne({
          _id: otpDocument._id,
          otp: hashedOtp,
          email,
          purpose: "register",
        });
        throw error;
      }

      return res.status(200).json({
        success: true,
        message: "OTP sent successfully.",
      });
    });

  } catch (error) {
    if (error.code === "OTP_PROCESSING") {
      return res.status(409).json({
        success: false,
        message: "OTP verification is currently being processed. Try again shortly.",
      });
    }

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


//* verifyRegistrationOTP ===================================
export const verifyRegistrationOtp = async (req, res) => {
  try {
    // Validate
    const { error, value } = verifyRegistrationOTPSchema.validate(req.body);

    if (error) {
      return res.status(422).json({
        success: false,
        message: "Invalid email or OTP format.",
      });
    }

    const { email, otp } = value;

    // OTP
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

    if (otpDocument.expiresAt <= new Date()) {
      await OTP.deleteOne({
        _id: otpDocument._id,
        otp: otpDocument.otp,
        email: otpDocument.email,
        purpose: "register",
        "userData._processingToken": { $exists: false },
      });

      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      });
    }

    if (otpDocument.attempts >= MAX_OTP_ATTEMPTS) {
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
    const isValidOtp = isOtpHash && await compareOTP(otp, otpDocument.otp);
    if (!isValidOtp) {
      const updatedOtp = await incrementOTPAttempts(otpDocument);
      if (!updatedOtp) {
        const conflict = await checkCurrentOtp(otpDocument);
        return res.status(conflict.status).json({
          success: false,
          message: conflict.message,
        });
      }
      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
      });
    }

    let user = await User.findOne({ email });
    if (user?.isVerified) {
      return res.status(409).json({
        success: false,
        message: "Email already exists.",
      });
    }

    const claim = await claimOTP(otpDocument);
    if (!claim) {
      const conflict = await checkCurrentOtp(otpDocument);
      return res.status(conflict.status).json({
        success: false,
        message: conflict.message,
      });
    }

    const claimedOtp = claim.otpDocument;
    const registrationData = { ...claimedOtp.userData };
    delete registrationData._processingToken;

    try {
      if (user) {
        user.username = registrationData.username || user.username;
        user.phone = registrationData.phone ?? user.phone;
        if (registrationData.password) {
          user.password = registrationData.password;
          user.$locals.passwordAlreadyHashed = true;
        }
        user.isVerified = true;
        await user.save();
      } else {
        user = new User(registrationData);
        user.$locals.passwordAlreadyHashed = true;
        user.isVerified = true;
        await user.save();
      }
    } catch (error) {
      await releaseOTPClaim(claimedOtp, claim.claimToken);
      throw error;
    }

    let otpFinalized;
    try {
      otpFinalized = await finalizeOTPClaim(claimedOtp, claim.claimToken);
    } catch {
      otpFinalized = false;
    }
    if (!otpFinalized) {
      return res.status(500).json({
        success: false,
        message: "Account was activated, but OTP cleanup could not be confirmed. Contact support.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Account verified and created successfully.",
      data: { user },
    });

  } catch (error) {
    if (error.code === "OTP_PROCESSING") {
      return res.status(409).json({
        success: false,
        message: "OTP verification is currently being processed. Try again shortly.",
      });
    }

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
