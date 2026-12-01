
import express from 'express';
import { auth } from '../middleware/auth.middleware.js';

import {
    getCart,
    addItem,
    updateItemQuantity,
    removeItem,
    clearCart
} from '../controllers/cart.controller.js';

const router = express.Router();

router.use(auth);

router.get('/', getCart);
router.post('/items', addItem);
router.patch('/items/:productId', updateItemQuantity);
router.delete('/items/:productId', removeItem);
router.delete('/', clearCart);

export default router;
