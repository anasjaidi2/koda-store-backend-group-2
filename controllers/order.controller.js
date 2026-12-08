import { createCashOrderFromCart } from '../services/order.checkout.service.js';

export async function checkoutCashOrder(req, res, next) {
  try {
    const userId = req.user?._id || req.user?.id;
    const { shippingAddress, customerNote, adminNote } = req.body;

    if (
      !shippingAddress ||
      !shippingAddress.fullName ||
      !shippingAddress.phone ||
      !shippingAddress.city ||
      !shippingAddress.street
    ) {
      const err = new Error('Complete shippingAddress (fullName, phone, city, street) is required');
      err.status = 400;
      err.code = 'INVALID_SHIPPING_ADDRESS';
      return next(err);
    }

    const order = await createCashOrderFromCart({
      userId,
      shippingAddress,
      customerNote,
      adminNote,
    });

    return res.status(201).json({
      success: true,
      message: 'Cash order created successfully',
      data: order,
    });
  } catch (error) {
    return next(error);
  }
}