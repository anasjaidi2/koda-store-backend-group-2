import express from 'express';
import { auth, adminOnly } from '../middleware/auth.middleware.js';
import { login, logout, logoutAll, getMe, deleteAccount, changePassword } from '../controllers/auth/auth.controller.js';
import { sendRegisterOtp, verifyRegistrationOtp } from '../controllers/auth/registerAndOtp.js';
import { sendPasswordRecoveryOtp, verifyPasswordRecoveryOtp } from '../controllers/auth/forgitPasswordAndOtp.js';

const router = express.Router();

//* Registration ==============
router.post('/register', sendRegisterOtp);
router.post('/register/send-otp', sendRegisterOtp);
router.post("/verify-otp", verifyRegistrationOtp);

//* PasswordRecovery ==========
router.post('/forgot-password/send-otp', sendPasswordRecoveryOtp);
router.post("/forgot-password/verify-otp", verifyPasswordRecoveryOtp);

//* else ======================
router.get('/me', auth, getMe);
router.post('/login', login);
router.post('/logout', auth, logout);
router.post('/change-password', auth, changePassword);

//* Additional ================
router.post('/logoutAll', auth, logoutAll);
router.post('/deleteAccount', auth, deleteAccount);

export default router;