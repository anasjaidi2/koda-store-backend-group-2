import mongoose from "mongoose"
import { calculatePricing } from "../utils/pricing.js";
const CartItemSchema = mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    image: {
        type: String,
        default: ""
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
        default: 1,
        validate: {
            validator: Number.isInteger,
            message: "Quantity must be an integer"
        }
    }
}, { _id: false })


const cartSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        unique: true,
        ref: "User"
    },
    items: {
        type: [CartItemSchema],
        default: []
    },
    coupon: {
        code: {
            type: String,
            trim: true,
            uppercase: true
        },
        discountType: {
            type: String,
            enum: ["percentage", "fixed"]
        },
        discountValue: {
            type: Number,
            min: 0
        }
    },
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
})



// Shared pricing calculation
cartSchema.virtual("pricing").get(function () {
    return calculatePricing(this.items, this.coupon);
});

// Subtotal
cartSchema.virtual("subtotal").get(function () {
    return this.pricing.subtotal;
});

// Shipping Fee
cartSchema.virtual("shippingFee").get(function () {
    return this.pricing.shippingFee;
});

// VAT (14%)
cartSchema.virtual("tax").get(function () {
    return this.pricing.tax;
});

// Coupon Discount
cartSchema.virtual("discountAmount").get(function () {
    return this.pricing.discountAmount;
});

// Total
cartSchema.virtual("total").get(function () {
    return this.pricing.total;
});

// Item Count
cartSchema.virtual("itemCount").get(function () {
    return this.items.reduce((count, item) => {
        return count + item.quantity;
    }, 0);
});

const Cart = mongoose.model("Cart", cartSchema);
export default Cart;