import { catchAsync } from '../middleware/error.middleware.js';
import { AppError } from '../middleware/error.middleware.js';
import { Op } from 'sequelize';
import { sequelize } from '../config/db.js';
import User from '../models/User.js';
import Camp from '../models/Camp.js';

/**
 * Supabase callback: frontend signs in/up via Supabase Auth, then calls this
 * endpoint with the Supabase auth user ID. The backend looks up or creates the
 * backend profile (role, camp, etc.) and returns it so the frontend can set
 * its local auth state.
 */
export const supabaseCallback = catchAsync(async (req, res) => {
  const { supabaseAuthId } = req.body;

  if (!supabaseAuthId) {
    throw new AppError('Supabase auth ID is required', 400);
  }

  let user = await User.findOne({ where: { supabaseAuthId } });

  if (!user) {
    throw new AppError('No backend profile found for this Supabase user. Please contact an admin.', 404);
  }

  user.lastLoginAt = new Date();
  await user.save();

  res.json({
    success: true,
    message: 'Profile synced',
    data: {
      user: user.toJSON(),
    },
  });
});

export const getMe = catchAsync(async (req, res) => {
  const user = await User.findByPk(req.userId);

  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.json({
    success: true,
    data: { user: user.toJSON() }
  });
});

export const updateProfile = catchAsync(async (req, res) => {
  const { name, phone } = req.body;

  const [, [user]] = await User.update(
    { name, phone },
    { where: { id: req.userId }, returning: true }
  );

  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.json({
    success: true,
    message: 'Profile updated',
    data: { user: user.toJSON() }
  });
});

// Admin-only user management
export const getUsers = catchAsync(async (req, res) => {
  const { page = 1, limit = 20, search, role, isActive } = req.query;
  const where = {};
  if (role) where.role = role;
  if (isActive !== undefined) where.isActive = isActive === 'true';
  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { email: { [Op.iLike]: `%${search}%` } }
    ];
  }

  const skip = (page - 1) * limit;
  const users = await User.findAll({
    where,
    offset: skip,
    limit: parseInt(limit),
    order: [['createdAt', 'DESC']],
    include: [{ model: Camp, as: 'camp', attributes: ['id', 'name'] }]
  });

  const total = await User.count({ where });

  res.json({
    success: true,
    data: {
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    }
  });
});

export const getUser = catchAsync(async (req, res) => {
  const user = await User.findByPk(req.params.id, {
    include: [{ model: Camp, as: 'camp', attributes: ['id', 'name'] }],
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.json({
    success: true,
    data: { user: user.toJSON() }
  });
});

export const updateUser = catchAsync(async (req, res) => {
  const { name, phone, role, campId, isActive } = req.body;

  const updateData = {};
  if (name) updateData.name = name;
  if (phone) updateData.phone = phone;
  if (role) updateData.role = role;
  if (campId !== undefined) updateData.campId = campId || null;
  if (isActive !== undefined) updateData.isActive = isActive;

  const [, [user]] = await User.update(updateData, {
    where: { id: req.params.id },
    returning: true,
    include: [{ model: Camp, as: 'camp', attributes: ['id', 'name'] }],
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.json({
    success: true,
    message: 'User updated successfully',
    data: { user: user.toJSON() }
  });
});

// Get all dispatchers (for dispatcher assignment dropdown)
export const getDispatchers = catchAsync(async (req, res) => {
  const dispatchers = await User.findAll({
    where: { role: 'dispatcher' },
    attributes: ['id', 'name', 'email']
  });

  res.json({
    success: true,
    data: { dispatchers }
  });
});

// Join a camp (coordinator self-assignment)
export const joinCamp = catchAsync(async (req, res) => {
  const { campId } = req.body;

  if (!campId) {
    throw new AppError('Camp ID is required', 400);
  }

  const camp = await Camp.findByPk(campId);
  if (!camp) {
    throw new AppError('Camp not found', 404);
  }

  const user = await User.findByPk(req.userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  user.campId = campId;
  await user.save();

  res.json({
    success: true,
    message: `Joined camp: ${camp.name}`,
    data: { user: user.toJSON() }
  });
});