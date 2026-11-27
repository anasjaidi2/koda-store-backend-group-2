import mongoose from "mongoose"
const CartItemSchema = mongoose.Schema({
    product: {
        type: mongoose.schema.Types.ObjectId,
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
        type: mongoose.schema.Types.ObjectId,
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


// Subtotal
cartSchema.virtual("subtotal").get(function () {
    return this.items.reduce((sum, item) => {
        return sum + (item.price * item.quantity);
    }, 0);
});


// Discount Amount
cartSchema.virtual("discountAmount").get(function () {
    if (!this.coupon) return 0;

    const { discountType, discountValue } = this.coupon;

    if (discountType === "percentage") {
        return this.subtotal * (discountValue / 100);
    }

    if (discountType === "fixed") {
        return Math.min(discountValue, this.subtotal);
    }

    return 0;
});


// Total
cartSchema.virtual("total").get(function () {
    return Math.max(0, this.subtotal - this.discountAmount);
});


//  Item Count
cartSchema.virtual("itemCount").get(function () {
    return this.items.reduce((count, item) => {
        return count + item.quantity;
    }, 0);
});

const Cart = mongoose.model("Cart", cartSchema);
export default Cart;