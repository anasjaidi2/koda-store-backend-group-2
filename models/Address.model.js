const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema({
    country: {
        type: String,
        required: true,
        trim: true
    },
    city: {
        type: String,
        required: true,
        trim: true
    },
    street: {
        type: String,
        required: true,
        trim: true
    },
    building: {
        type: String,
        trim: true
    },
    postalCode: {
        type: String,
        trim: true
    }
}, { timestamps: true });

module.exports = addressSchema;