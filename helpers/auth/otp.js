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
  const filter = {
    email: normalizedEmail,
    purpose,
    "userData._processingToken": { $exists: false },
  };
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
      const error = new Error("An OTP verification is currently being processed.");
      error.code = "OTP_PROCESSING";
      throw error;
    }

    return otpDocument;
  }
};

//* claimOTP
export const claimOTP = async (otpDocument) => {
  const claimToken = crypto.randomUUID();
  const claimedOtp = await OTP.findOneAndUpdate(
    {
      _id: otpDocument._id,
      otp: otpDocument.otp,
      email: otpDocument.email,
      purpose: otpDocument.purpose,
      expiresAt: { $gt: new Date() },
      attempts: { $lt: MAX_OTP_ATTEMPTS },
      "userData._processingToken": { $exists: false },
    },
    {
      $set: { "userData._processingToken": claimToken },
    },
    { new: true }
  );

  return claimedOtp ? { otpDocument: claimedOtp, claimToken } : null;
};

//* releaseOTPClaim
export const releaseOTPClaim = (otpDocument, claimToken) => {
  return OTP.updateOne(
    {
      _id: otpDocument._id,
      otp: otpDocument.otp,
      email: otpDocument.email,
      purpose: otpDocument.purpose,
      "userData._processingToken": claimToken,
    },
    {
      $unset: { "userData._processingToken": 1 },
    }
  );
};

//* incrementOTPAttempts
export const incrementOTPAttempts = (otpDocument) => {
  return OTP.findOneAndUpdate(
    {
      _id: otpDocument._id,
      otp: otpDocument.otp,
      email: otpDocument.email,
      purpose: otpDocument.purpose,
      expiresAt: { $gt: new Date() },
      attempts: { $lt: MAX_OTP_ATTEMPTS },
      "userData._processingToken": { $exists: false },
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
export const consumeOTP = async (otpDocument, claimToken) => {
  if (typeof claimToken !== "string" || !claimToken) {
    return null;
  }

  return OTP.findOneAndDelete({
    _id: otpDocument._id,
    otp: otpDocument.otp,
    email: otpDocument.email,
    purpose: otpDocument.purpose,
    attempts: { $lt: MAX_OTP_ATTEMPTS },
    "userData._processingToken": claimToken,
  });
};

//* finalizeOTPClaim
export const finalizeOTPClaim = async (otpDocument, claimToken) => {
  try {
    const consumedOtp = await consumeOTP(otpDocument, claimToken);
    if (consumedOtp) {
      return true;
    }
  } catch {
    // A failed response can leave the outcome of the atomic delete unknown.
  }

  const currentOtp = await OTP.findById(otpDocument._id);
  if (!currentOtp) {
    return true;
  }

  const stillOwned =
    currentOtp.otp === otpDocument.otp &&
    currentOtp.email === otpDocument.email &&
    currentOtp.purpose === otpDocument.purpose &&
    currentOtp.userData?._processingToken === claimToken;
  if (!stillOwned) {
    return false;
  }

  const retriedConsume = await consumeOTP(otpDocument, claimToken);
  if (retriedConsume) {
    return true;
  }

  return !(await OTP.exists({
    _id: otpDocument._id,
    otp: otpDocument.otp,
    email: otpDocument.email,
    purpose: otpDocument.purpose,
    "userData._processingToken": claimToken,
  }));
};

//* checkCurrentOtp
export const checkCurrentOtp = async (otpDocument) => {
  const currentOtp = await OTP.findById(otpDocument._id);

  if (!currentOtp) {
    return { status: 404, message: "OTP not found or already used." };
  }

  if (
    currentOtp.otp !== otpDocument.otp ||
    currentOtp.email !== otpDocument.email ||
    currentOtp.purpose !== otpDocument.purpose
  ) {
    return { status: 400, message: "OTP was replaced. Please use the latest OTP." };
  }

  if (currentOtp.userData?._processingToken) {
    return { status: 409, message: "OTP verification is already being processed." };
  }

  if (currentOtp.expiresAt <= new Date()) {
    return { status: 400, message: "OTP has expired. Please request a new one." };
  }

  if (currentOtp.attempts >= MAX_OTP_ATTEMPTS) {
    return { status: 429, message: "Too many attempts. Please request a new OTP." };
  }

  return { status: 404, message: "OTP not found or already used." };
};