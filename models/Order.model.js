import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Quantity must be an integer',
      },
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    postalCode: { type: String, trim: true, default: '' },
    country: { type: String, required: true, trim: true, default: 'Palestine' },
  },
  { _id: false }
);

const ORDER_STATUS_ENUM = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    shippingFee: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    tax: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    discounts: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    finalAmount: {
      type: Number,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'stripe'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    status: {
      type: String,
      enum: ORDER_STATUS_ENUM,
      default: 'pending',
    },
    orderStatus: {
      type: String,
      enum: ORDER_STATUS_ENUM,
      default: 'pending',
    },
    customerNote: {
      type: String,
      trim: true,
      default: '',
    },
    adminNote: {
      type: String,
      trim: true,
      default: '',
    },
    deliveredAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
    stripeSessionId: {
      type: String,
      trim: true,
    },
    stripePaymentIntentId: {
      type: String,
      trim: true,
    },
    paidAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.pre('validate', function syncOrderFields(next) {
  const activeStatus = this.status || this.orderStatus || 'pending';
  this.status = activeStatus;
  this.orderStatus = activeStatus;

  const calculatedTotal = Math.max(
    0,
    Number(
      (
        Number(this.subtotal || 0) +
        Number(this.shippingFee || 0) +
        Number(this.tax || 0) -
        Number(this.discounts || 0)
      ).toFixed(2)
    )
  );

  if (this.totalPrice === undefined || this.totalPrice === null) {
    this.totalPrice =
      this.finalAmount !== undefined && this.finalAmount !== null
        ? this.finalAmount
        : calculatedTotal;
  }

  if (this.finalAmount === undefined || this.finalAmount === null) {
    this.finalAmount = this.totalPrice;
  }

  next();
});

const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);

export default Order;