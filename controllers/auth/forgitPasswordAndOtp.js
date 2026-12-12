import OTP from "../../models/OTP.model.js";
import User from "../../models/User.model.js";

import { passwordRecoverySchema, verifyPasswordRecoveryOTPSchema } from "../../validation/auth.validator.js";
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
  MAX_OTP_ATTEMPTS,
} from "../../helpers/auth/otp.js";

const respondWithGenericRecoveryMessage = (res) => res.status(200).json({
  success: true,
  message: "If the account exists, a password reset OTP will be sent.",
});

const respondWithGenericVerificationFailure = (res) => res.status(400).json({
  success: false,
  message: "Invalid or expired password reset request.",
});

//* sendPasswordRecoveryOtp ===================================
export const sendPasswordRecoveryOtp = async (req, res) => {
  try {
    const { error, value } = passwordRecoverySchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      return res.status(422).json({
        success: false,
        message: "Invalid email.",
      });
    }

    const { email } = value;

    return await serializeOtpRequest(email, "forgot-password", async () => {
      let existingUser;
      try {
        existingUser = await User.findOne({ email });
      } catch (error) {
        console.error("Password recovery account lookup failed.");
        throw error;
      }

      if (!existingUser) {
        return respondWithGenericRecoveryMessage(res);
      }

      let otp;
      let hashedOtp;
      try {
        otp = generateOTP();
        hashedOtp = await hashOTP(otp);
      } catch {
        console.error("Password recovery OTP generation or hashing failed.");
        return respondWithGenericRecoveryMessage(res);
      }

      let otpDocument;
      try {
        otpDocument = await upsertOTP({
          email,
          hashedOtp,
          purpose: "forgot-password",
          userData: {
            email,
          },
        });
      } catch {
        console.error("Password recovery OTP persistence failed.");
        return respondWithGenericRecoveryMessage(res);
      }

      try {
        await sendEmail(
          email,
          "Password Reset Verification",
          `
            <div>
              <p>Your password reset code is:</p>
              <h1>${otp}</h1>
              <p>This code expires in 10 minutes.</p>
            </div>
          `
        );
      } catch {
        console.error("Password recovery email delivery failed.");
        try {
          await OTP.deleteOne({
            _id: otpDocument._id,
            otp: hashedOtp,
            email,
            purpose: "forgot-password",
            "userData._processingToken": { $exists: false },
          });
        } catch {
          console.error("Password recovery OTP cleanup after delivery failure failed.");
        }
        return respondWithGenericRecoveryMessage(res);
      }

      return respondWithGenericRecoveryMessage(res);
    })

  } catch (error) {
    if (error.code === "OTP_PROCESSING") {
      return respondWithGenericRecoveryMessage(res);
    }

    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
}

//* verifyPasswordRecoveryOTP ===================================
export const verifyPasswordRecoveryOtp = async (req, res) => {
  try {
    // Validate
    const { error, value } = verifyPasswordRecoveryOTPSchema.validate(req.body)
    if (error) {
      return res.status(422).json({
        success: false,
        message: "Invalid data.",
      });
    }
    const { email, otp, newPassword } = value

    // OTP
    const otpDocument = await OTP.findOne({
      email,
      purpose: "forgot-password"
    })

    if (!otpDocument) {
      return respondWithGenericVerificationFailure(res);
    }

    if (otpDocument.expiresAt <= new Date()) {
      await OTP.deleteOne({
        _id: otpDocument._id,
        otp: otpDocument.otp,
        email: otpDocument.email,
        purpose: "forgot-password",
        "userData._processingToken": { $exists: false },
      });

      return respondWithGenericVerificationFailure(res);
    }

    if (otpDocument.attempts >= MAX_OTP_ATTEMPTS) {
      return respondWithGenericVerificationFailure(res);
    }

    if (!otpDocument.userData || otpDocument.userData.email !== email) {
      return respondWithGenericVerificationFailure(res);
    }

    const user = await User.findOne({ email });
    if (!user) {
      return respondWithGenericVerificationFailure(res);
    }

    const isOtpHash = /^\$2[aby]\$\d{2}\$/.test(otpDocument.otp);
    const isValidOtp = isOtpHash && await compareOTP(otp, otpDocument.otp);

    if (!isValidOtp) {
      const updatedOtp = await incrementOTPAttempts(otpDocument);
      if (!updatedOtp) {
        return respondWithGenericVerificationFailure(res);
      }
      return respondWithGenericVerificationFailure(res);
    }

    const claim = await claimOTP(otpDocument);
    if (!claim) {
      return respondWithGenericVerificationFailure(res);
    }

    const claimedOtp = claim.otpDocument;
    try {
      user.password = newPassword;
      user.tokens = [];
      await user.save();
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
        message: "Password was updated, but OTP cleanup could not be confirmed. Contact support.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Password reset successfully.",
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
}
