import express from 'express';
import { auth } from '../middleware/auth.middleware.js';
import { login, logout, logoutAll, getMe, deleteAccount } from '../controllers/auth.controller.js';

const router = express.Router();

router.post('/login', login);
router.post('/logout', auth, logout);
router.get('/me', auth, getMe);


// Additional
// Compatibility alias: authentication is shared; protect admin resources with
// auth followed by adminOnly, after Login has established the user's identity.
router.post('/loginAdmin', login);
router.post('/logoutAll', auth, logoutAll);
router.post('/deleteAccount', auth, deleteAccount);

export default router;
