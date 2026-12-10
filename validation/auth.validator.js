import Joi from "joi";

//* login

export const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required()
});

//* Registration

export const registerSchema = Joi.object({
  username: Joi.string().trim().min(1).max(120).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])/)
    .required(),
  phone: Joi.string().trim().optional(),
});

export const verifyRegistrationOTPSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  otp: Joi.string()
    .length(6)
    .pattern(/^[0-9]+$/)
    .required(),
});

//* passwordRecovery

export const passwordRecoverySchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
})

export const verifyPasswordRecoveryOTPSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  otp: Joi.string()
    .length(6)
    .pattern(/^[0-9]+$/)
    .required(),
  newPassword: Joi.string()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])/)
    .required(),
});

export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])/)
    .required(),
});
