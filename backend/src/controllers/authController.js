import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { userRepo } from '../repositories/userRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const SALT_ROUNDS = 12;

function generateToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
}

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Email and password are required.', 400);

  const normalizedEmail = email.toLowerCase().trim();
  const user = await userRepo.findByEmail(normalizedEmail);

  // Dev-only diagnostic logging (no sensitive data)
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[AUTH] login attempt: email="${normalizedEmail}" found=${!!user} status=${user?.status} hasHash=${!!user?.password_hash} hashLen=${user?.password_hash?.length ?? 0}`);
  }

  if (!user) throw new AppError('Invalid credentials.', 401);
  if (user.status === 'pending') throw new AppError('Account not yet activated. Please activate your account first.', 403);
  if (user.status === 'inactive') throw new AppError('Account is inactive. Contact the coordinator.', 403);
  if (!user.password_hash) throw new AppError('Account not yet activated.', 403);

  const valid = await bcrypt.compare(password, user.password_hash);

  if (process.env.NODE_ENV !== 'production') {
    console.log(`[AUTH] bcrypt.compare result=${valid} for email="${normalizedEmail}"`);
  }

  if (!valid) throw new AppError('Invalid credentials.', 401);

  const token = generateToken(user.id);
  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
      status: user.status,
    }
  });
});

// POST /api/auth/activate
export const activate = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Email and password are required.', 400);
  if (password.length < 8) throw new AppError('Password must be at least 8 characters.', 400);

  const user = await userRepo.findByEmail(email.toLowerCase().trim());
  if (!user) throw new AppError('No account found with that email.', 404);
  if (user.status === 'active') throw new AppError('Account is already activated. Please log in.', 409);
  if (user.status === 'inactive') throw new AppError('Account is inactive. Contact the coordinator.', 403);

  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  await userRepo.activate(user.id, hash);

  const token = generateToken(user.id);
  res.json({
    success: true,
    message: 'Account activated successfully.',
    token,
    user: { id: user.id, email: user.email, first_name: user.first_name, last_name: user.last_name, role: user.role }
  });
});

// GET /api/auth/me
export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

// POST /api/auth/change-password
export const changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) throw new AppError('Both current and new password required.', 400);
  if (new_password.length < 8) throw new AppError('New password must be at least 8 characters.', 400);

  const user = await userRepo.findByEmail(req.user.email);
  const valid = await bcrypt.compare(current_password, user.password_hash);
  if (!valid) throw new AppError('Current password is incorrect.', 401);

  const hash = await bcrypt.hash(new_password, SALT_ROUNDS);
  await userRepo.activate(req.user.id, hash); // reuse — just updates hash
  res.json({ success: true, message: 'Password changed successfully.' });
});

