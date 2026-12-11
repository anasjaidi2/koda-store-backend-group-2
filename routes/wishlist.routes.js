import express from 'express';
import { auth } from '../middleware/auth.middleware.js';
import {
    getMyWishlist,
    addToWishlist,
    removeFromWishlist,
    clearWishlist
} from '../controllers/wishlist.controller.js';

const router = express.Router();

router.get('/my', auth, getMyWishlist);

router.post('/add/:productId', auth, addToWishlist);

router.delete('/remove/:productId', auth, removeFromWishlist);

router.delete('/clear', auth, clearWishlist);

export default router;
