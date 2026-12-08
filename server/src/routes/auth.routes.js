import { Router } from 'express';
import { body } from 'express-validator';
import {
  supabaseCallback,
  getMe,
  updateProfile,
  getUsers,
  getUser,
  updateUser,
  getDispatchers,
  joinCamp,
} from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../utils/validate.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Public: Supabase auth callback (frontend signs in/up via Supabase, then syncs profile here)
router.post('/supabase-callback', authenticate, authRateLimiter, [body('supabaseAuthId').notEmpty().withMessage('Supabase auth ID required')], validate, supabaseCallback);

// Protected routes (authenticated users)
router.get('/me', authenticate, getMe);
router.patch('/profile', authenticate, [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 100 }).withMessage('Name too long'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number')
], validate, updateProfile);

// Admin-only user management
router.get('/users', authenticate, authorize('admin'), getUsers);
router.get('/users/:id', authenticate, authorize('admin'), getUser);
router.patch('/users/:id', authenticate, authorize('admin'), updateUser);

// Get all dispatchers (for dispatcher assignment dashboard)
router.get('/dispatchers', authenticate, authorize('admin', 'dispatcher'), getDispatchers);

// Join a camp (coordinator self-assignment)
router.patch('/join-camp', authenticate, authorize('admin', 'coordinator'), joinCamp);

export default router;
