import mongoose from 'mongoose';
import Wishlist from '../models/Wishlist.model.js'
import Product from '../models/Product.js'

export const getMyWishlist = async (req, res) => {
    try {
        const wishlist = await Wishlist.findOne({
            user : req.user._id
        });

        if(!wishlist){
            return res.status(200).json({
                data : {
                    products: []
                }
            });
        }

        return res.status(200).json({
            data: wishlist
        });

    } catch(error){
        return res.status(500).json({
            error: {
                code: 'SERVER_ERROR',
                message: 'Something went wrong'
            }
        });
    }
};


export const addToWishlist = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.isObjectIdOrHexString(productId)) {
            return res.status(422).json({
                error: {
                    code: 'INVALID_PRODUCT_ID',
                    message: 'Invalid product ID'
                }
            });
        }

        const product = await Product.findById(productId);

        if (!product) {
            return res.status(404).json({
                error: {
                    code: 'PRODUCT_NOT_FOUND',
                    message: 'Product not found'
                }
            });
        }

        let wishlist = await Wishlist.findOneAndUpdate(
            { user: req.user._id },
            { $addToSet: { products: productId } },
            { new: true }
        );

        if (!wishlist) {
            try {
                wishlist = await Wishlist.create({
                    user: req.user._id,
                    products: [productId]
                });
            } catch (error) {
                if (error.code !== 11000) {
                    throw error;
                }

                wishlist = await Wishlist.findOneAndUpdate(
                    { user: req.user._id },
                    { $addToSet: { products: productId } },
                    { new: true }
                );
            }
        }

        if (!wishlist) {
            throw new Error('Failed to update wishlist');
        }

        await wishlist.populate('products');

        return res.status(200).json({
            data: wishlist
        });

    } catch (error) {
        return res.status(500).json({
            error: {
                code: 'SERVER_ERROR',
                message: 'Something went wrong'
            }
        });
    }
};

export const removeFromWishlist = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.isObjectIdOrHexString(productId)) {
            return res.status(422).json({
                error: {
                    code: 'INVALID_PRODUCT_ID',
                    message: 'Invalid product ID'
                }
            });
        }

        const wishlist = await Wishlist.findOneAndUpdate(
            { user: req.user._id },
            { $pull: { products: productId } },
            { new: true }
        );

        if (!wishlist) {
            return res.status(404).json({
                error: {
                    code: 'WISHLIST_NOT_FOUND',
                    message: 'Wishlist not found'
                }
            });
        }

        await wishlist.populate('products');

        return res.status(200).json({
            data: wishlist
        });

    } catch (error) {
        return res.status(500).json({
            error: {
                code: 'SERVER_ERROR',
                message: 'Something went wrong'
            }
        });
    }
};

export const clearWishlist = async (req, res) => {
    try {
        const wishlist = await Wishlist.findOneAndUpdate(
            {user: req.user._id},
            {$set: {products: []}},
            {new: true}
        );

        if (!wishlist) {
            return res.status(404).json({
                error: {
                    code: 'WISHLIST_NOT_FOUND',
                    message: 'Wishlist not found'
                }
            });
        }

        await wishlist.populate('products');

        return res.status(200).json({
            data: wishlist
        });
    
    }catch (error) {
        return res.status(500).json({
            error: {
                code: 'SERVER_ERROR',
                message: 'Something went wrong'
            }
        });
    }
};