import User from '../models/User.model.js';
import {updateProfileSchema,addAddressSchema,updateAddressSchema, addressIdParamSchema} from '../validation/profile.validator.js';

const formatValidationError = (error) => ({
  status: 422,
  code: 'VALIDATION_ERROR',
  message: 'Invalid request data',
  fields: error.details.map((detail) => ({
    field: detail.path.join('.'),
    message: detail.message
  }))
});

const sendError = (res, status, code, message, fields) => {
  const payload = { error: { code, message } };
  if (fields) payload.error.fields = fields;
  return res.status(status).json(payload);
};

export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }
    return res.status(200).json({ data: { user } });
  } catch (err) {
    return next(err);
  }
};
export const updateAddress = async (req, res, next) => {
  try {
    const { error: paramError } = addressIdParamSchema.validate(req.params, {
      abortEarly: false
    });
    if (paramError) {
      return sendError(res, 400, 'INVALID_ID', 'Invalid address ID');
    }

    const { error, value } = updateAddressSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: false
    });
    if (error) {
      const formatted = formatValidationError(error);
      return sendError(res, formatted.status, formatted.code, formatted.message, formatted.fields);
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }

    const address = user.addresses.id(req.params.addressId);
    if (!address) {
      return sendError(res, 404, 'ADDRESS_NOT_FOUND', 'Address not found');
    }

    if (value.isDefault === true) {
      user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    Object.assign(address, value);

    // ضمان وجود عنوان افتراضي واحد دائماً طالما لدى المستخدم عناوين
    if (user.addresses.length > 0 && !user.addresses.some((addr) => addr.isDefault)) {
      const fallbackAddress =
        user.addresses.find((addr) => String(addr._id) !== String(address._id)) || address;
      fallbackAddress.isDefault = true;
    }

    await user.save();

    return res.status(200).json({
      data: { address, addresses: user.addresses }
    });
  } catch (err) {
    return next(err);
  }
};
export const getAddresses = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('addresses');
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }
    return res.status(200).json({ data: { addresses: user.addresses || [] } });
  } catch (err) {
    return next(err);
  }
};

export const addAddress = async (req, res, next) => {
  try {
    const { error, value } = addAddressSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: false
    });
    if (error) {
      const formatted = formatValidationError(error);
      return sendError(res, formatted.status, formatted.code, formatted.message, formatted.fields);
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }

    const shouldBeDefault = Boolean(value.isDefault) || user.addresses.length === 0;
    if (shouldBeDefault) {
      user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    user.addresses.push({ ...value, isDefault: shouldBeDefault });
    await user.save();

    const createdAddress = user.addresses[user.addresses.length - 1];
    return res.status(201).json({
      data: { address: createdAddress, addresses: user.addresses }
    });
  } catch (err) {
    return next(err);
  }
};

export const updateAddress = async (req, res, next) => {
  try {
    const { error: paramError } = addressIdParamSchema.validate(req.params, {
      abortEarly: false
    });
    if (paramError) {
      return sendError(res, 400, 'INVALID_ID', 'Invalid address ID');
    }

    const { error, value } = updateAddressSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: false
    });
    if (error) {
      const formatted = formatValidationError(error);
      return sendError(res, formatted.status, formatted.code, formatted.message, formatted.fields);
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }

    const address = user.addresses.id(req.params.addressId);
    if (!address) {
      return sendError(res, 404, 'ADDRESS_NOT_FOUND', 'Address not found');
    }

    if (value.isDefault === true) {
      user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    Object.assign(address, value);
    await user.save();

    return res.status(200).json({
      data: { address, addresses: user.addresses }
    });
  } catch (err) {
    return next(err);
  }
};

export const deleteAddress = async (req, res, next) => {
  try {
    const { error: paramError } = addressIdParamSchema.validate(req.params, {
      abortEarly: false
    });
    if (paramError) {
      return sendError(res, 400, 'INVALID_ID', 'Invalid address ID');
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }

    const address = user.addresses.id(req.params.addressId);
    if (!address) {
      return sendError(res, 404, 'ADDRESS_NOT_FOUND', 'Address not found');
    }

    const wasDefault = Boolean(address.isDefault);
    address.deleteOne();

    if (wasDefault && user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
      user.addresses[0].isDefault = true;
    }

    await user.save();

    return res.status(200).json({
      data: { addresses: user.addresses }
    });
  } catch (err) {
    return next(err);
  }
};