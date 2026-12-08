import { Router } from 'express';
import { auth } from '../middleware/auth.middleware.js';
import {
  getProfile,
  updateProfile,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress
} from '../controllers/profile.controller.js';

const router = Router();

router.use(auth);

router.get('/profile', getProfile);
router.patch('/profile', updateProfile);

router.get('/addresses', getAddresses);
router.post('/addresses', addAddress);
router.patch('/addresses/:addressId', updateAddress);
router.delete('/addresses/:addressId', deleteAddress);

export default router;