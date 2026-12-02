import Joi from 'joi';

const objectId = Joi.string().hex().length(24);

const addressFields = {
  street: Joi.string().trim().min(1).max(200),
  city: Joi.string().trim().min(1).max(100),
  state: Joi.string().trim().min(1).max(100),
  postalCode: Joi.string().trim().max(30).allow(''),
  country: Joi.string().trim().min(1).max(100),
  isDefault: Joi.boolean()
};

export const addressIdParamSchema = Joi.object({
  addressId: objectId.required()
});

export const updateProfileSchema = Joi.object({
  username: Joi.string().trim().min(1).max(120),
  phone: Joi.string().trim().min(5).max(30).allow(''),
  avatar: Joi.string().trim().uri().allow('')
})
  .min(1)
  .unknown(false);

export const addAddressSchema = Joi.object({
  ...addressFields,
  street: addressFields.street.required(),
  city: addressFields.city.required(),
  country: addressFields.country.required()
}).unknown(false);

export const updateAddressSchema = Joi.object(addressFields)
  .min(1)
  .unknown(false);