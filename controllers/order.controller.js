import { createCashOrderFromCart } from '../services/order.checkout.service.js';

export async function checkoutCashOrder(req, res, next) {
  try {
    const { shippingAddress, customerNote } = req.valid.body;
    const order = await createCashOrderFromCart({
      userId: req.user._id,
      shippingAddress,
      customerNote,
    });

    const data = order.toObject();
    delete data.adminNote;
    return res.status(201).json({
      success: true,
      message: 'Cash order created successfully',
      data,
    });
  } catch (error) {
    return next(error);
  }
}
