import bcrypt from "bcryptjs";
import crypto from "crypto";
import OTP from "../../models/OTP.model.js";

//* Constants
export const OTP_EXPIRATION = 10 * 60 * 1000;
export const MAX_OTP_ATTEMPTS = 5;

//* generateOTP
export const generateOTP = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

//* hashOTP
export const hashOTP = (otp) => bcrypt.hash(otp, 10);

//* compareOTP
export const compareOTP = (otp, hashedOtp) =>
  bcrypt.compare(otp, hashedOtp);

//* upsertOTP
export const upsertOTP = async ({
  email,
  hashedOtp,
  purpose,
  userData,
}) => {
  const normalizedEmail = email.trim().toLowerCase();
  const filter = { email: normalizedEmail, purpose };
  const update = {
    $set: {
      email: normalizedEmail,
      otp: hashedOtp,
      expiresAt: new Date(Date.now() + OTP_EXPIRATION),
      attempts: 0,
      userData: userData ?? null,
    },
  };

  try {
    return await OTP.findOneAndUpdate(filter, update, {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    });
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    const otpDocument = await OTP.findOneAndUpdate(filter, update, {
      new: true,
      runValidators: true,
    });

    if (!otpDocument) {
      throw error;
    }

    return otpDocument;
  }
};

//* incrementOTPAttempts
export const incrementOTPAttempts = (otpDocument) => {
  return OTP.findOneAndUpdate(
    {
      _id: otpDocument._id,
      expiresAt: { $gt: new Date() },
      attempts: { $lt: MAX_OTP_ATTEMPTS },
    },
    {
      $inc: { attempts: 1 },
    },
    {
      new: true,
    }
  );
};

//* consumeOTP
export const consumeOTP = async (otpDocument) => {
  return OTP.findOneAndDelete({
    _id: otpDocument._id,
    email: otpDocument.email,
    purpose: otpDocument.purpose,
    expiresAt: { $gt: new Date() },
    attempts: { $lt: MAX_OTP_ATTEMPTS },
  });
};