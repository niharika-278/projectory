import { Router } from 'express';
import { login, activate, me, changePassword } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import rateLimit from 'express-rate-limit';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  message: { success: false, message: 'Too many requests. Please wait.' }
});

router.post('/login',          authLimiter, login);
router.post('/activate',       authLimiter, activate);
router.get( '/me',             authenticate, me);
router.post('/change-password', authenticate, changePassword);

export default router;

