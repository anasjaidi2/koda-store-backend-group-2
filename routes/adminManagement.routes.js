import { Router } from 'express';
import { auth, adminOnly } from '../middleware/auth.middleware.js';
import { getAdminDashboard } from '../controllers/adminDashboard.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  adminIdParams, adminOrderListQuery, adminOrderUpdateBody, adminUserCreateBody, adminUserListQuery, adminUserUpdateBody,adminCartListQuery,
  adminWishlistListQuery,
} from '../validation/adminManagement.validator.js';
import {
  createUser, deleteUser, getOrder, getUser, listOrders, listUsers, updateOrderStatus, updateUser, listCarts,listWishlists,getTopWishlistedProducts,
} from '../controllers/adminManagement.controller.js';

const router = Router();
const handle = (action) => (req, res, next) => action(req, res, next).catch(next);
const id = validate(adminIdParams, 'params');

router.get('/dashboard', auth, adminOnly, handle(getAdminDashboard));
router.get('/users', auth, adminOnly, validate(adminUserListQuery), handle(listUsers));
router.post('/users', auth, adminOnly, validate(adminUserCreateBody, 'body'), handle(createUser));
router.get('/users/:id', auth, adminOnly, id, handle(getUser));
router.patch('/users/:id', auth, adminOnly, id, validate(adminUserUpdateBody, 'body'), handle(updateUser));
router.delete('/users/:id', auth, adminOnly, id, handle(deleteUser));
router.get('/orders', auth, adminOnly, validate(adminOrderListQuery), handle(listOrders));
router.get('/orders/:id', auth, adminOnly, id, handle(getOrder));

router.patch('/orders/:id/status', auth, adminOnly, id, validate(adminOrderUpdateBody, 'body'), handle(updateOrderStatus));
router.get('/carts',auth,adminOnly,validate(adminCartListQuery),handle(listCarts));
router.get('/wishlists',auth,adminOnly,validate(adminWishlistListQuery),handle(listWishlists));
router.get('/wishlists/top-products',auth,adminOnly,handle(getTopWishlistedProducts));
export default router;
