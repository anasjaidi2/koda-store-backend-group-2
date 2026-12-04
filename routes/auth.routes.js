import express from 'express';
import { auth, adminOnly } from '../middleware/auth.middleware.js';
import { login, logout, logoutAll, getMe, deleteAccount } from '../controllers/auth/auth.controller.js';
import { sendRegisterOtp, verifyOTP } from '../controllers/auth/registerAndOtp.js';

const router = express.Router();

router.post('/register', sendRegisterOtp);
router.post('/register/send-otp', sendRegisterOtp);

router.post("/verify-otp", verifyOTP);
router.post('/login', login);
router.post('/logout', auth, logout);
router.get('/me', auth, getMe);


// Additional
router.post('/logoutAll', auth, logoutAll);
router.post('/deleteAccount', auth, deleteAccount);

export default router;