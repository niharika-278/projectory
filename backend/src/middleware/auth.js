import jwt from 'jsonwebtoken';
import { AppError } from './errorHandler.js';
import { query } from '../config/db.js';

// Verify JWT and attach user to req
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required.', 401));
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch fresh user from DB (don't trust token data for role)
    const rows = await query('SELECT id, email, first_name, last_name, role, status FROM users WHERE id = ?', [decoded.userId]);
    if (!rows.length) return next(new AppError('User not found.', 401));
    const user = rows[0];
    if (user.status !== 'active') return next(new AppError('Account is not active.', 403));

    // Check if faculty user is also coordinator
    if (user.role === 'faculty') {
      const ca = await query('SELECT id FROM coordinator_assignments WHERE user_id = ?', [user.id]);
      user.isCoordinator = ca.length > 0;
    } else {
      user.isCoordinator = user.role === 'coordinator';
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') return next(new AppError('Session expired. Please log in again.', 401));
    if (err.name === 'JsonWebTokenError') return next(new AppError('Invalid token.', 401));
    next(err);
  }
}

// Role authorization factory
export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new AppError('Authentication required.', 401));
    // Allow if user role matches, or if they're a coordinator (faculty+coordinator)
    const hasRole = roles.includes(req.user.role) || (req.user.isCoordinator && roles.includes('coordinator'));
    if (!hasRole) return next(new AppError('Access denied.', 403));
    next();
  };
}

// Coordinator-only
export function coordinatorOnly(req, res, next) {
  if (!req.user) return next(new AppError('Authentication required.', 401));
  if (req.user.role !== 'coordinator' && !req.user.isCoordinator) {
    return next(new AppError('Coordinator access required.', 403));
  }
  next();
}

// Faculty or coordinator
export function facultyOrCoordinator(req, res, next) {
  if (!req.user) return next(new AppError('Authentication required.', 401));
  if (req.user.role !== 'faculty' && req.user.role !== 'coordinator' && !req.user.isCoordinator) {
    return next(new AppError('Faculty access required.', 403));
  }
  next();
}

