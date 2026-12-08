import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { catchAsync } from '../middleware/error.middleware.js';
import { AppError } from '../middleware/error.middleware.js';
import { validatePassword } from '../utils/password.js';
import { sequelize } from '../config/db.js';
import User from '../models/User.js';
import Camp from '../models/Camp.js';

const signAccessToken = (userId, tokenVersion) => {
  return jwt.sign({ userId, tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m',
    algorithm: 'HS256'
  });
};

const signRefreshToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d',
    algorithm: 'HS256'
  });
};

const hashRefreshToken = async (token) => {
  return bcrypt.hash(token, 12);
};

const verifyRefreshTokenHash = async (token, hash) => {
  return bcrypt.compare(token, hash);
};

const setRefreshTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });
};

const revokeAllUserTokens = async (userId) => {
  await User.update(
    { refreshToken: null, tokenVersion: sequelize.literal('"tokenVersion" + 1') },
    { where: { id: userId } }
  );
};

export const register = catchAsync(async (req, res) => {
  const { name, email, password, role, campId, phone } = req.body;

  const existingUser = await User.findOne({ where: { email } });
  if (existingUser) {
    throw new AppError('Email already registered', 400);
  }

  const allowedRoles = ['coordinator'];
  const userRole = allowedRoles.includes(role) ? role : 'coordinator';

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    role: userRole,
    campId: campId || undefined,
    phone
  });

  const accessToken = signAccessToken(user.id, user.tokenVersion);
  const refreshToken = signRefreshToken(user.id);

  user.refreshToken = await hashRefreshToken(refreshToken);
  await user.save();

  setRefreshTokenCookie(res, refreshToken);

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: {
      user: user.toJSON(),
      accessToken
    }
  });
});

export const login = catchAsync(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }

  const user = await User.unscoped().findOne({ where: { email } });
  if (!user) {
    throw new AppError('Invalid credentials', 401);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError('Invalid credentials', 401);
  }

  if (!user.isActive) {
    throw new AppError('Account is deactivated', 401);
  }

  if (!user.emailVerified) {
    throw new AppError('Email not verified. Please verify your email before logging in.', 403);
  }

  const accessToken = signAccessToken(user.id, user.tokenVersion);
  const refreshToken = signRefreshToken(user.id);

  user.refreshToken = await hashRefreshToken(refreshToken);
  user.lastLoginAt = new Date();
  await user.save();

  setRefreshTokenCookie(res, refreshToken);

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: user.toJSON(),
      accessToken
    }
  });
});

export const refresh = catchAsync(async (req, res) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    throw new AppError('Refresh token required', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch (error) {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = await User.unscoped().findByPk(decoded.userId);
  if (!user || !user.refreshToken) {
    throw new AppError('Invalid refresh token', 401);
  }

  const isValid = await verifyRefreshTokenHash(refreshToken, user.refreshToken);

  if (!isValid) {
    await revokeAllUserTokens(user.id);
    throw new AppError('Invalid refresh token - possible token reuse detected', 401);
  }

  const newAccessToken = signAccessToken(user.id, user.tokenVersion);
  const newRefreshToken = signRefreshToken(user.id);

  user.refreshToken = await hashRefreshToken(newRefreshToken);
  await user.save();

  setRefreshTokenCookie(res, newRefreshToken);

  res.json({
    success: true,
    data: {
      accessToken: newAccessToken
    }
  });
});

export const logout = catchAsync(async (req, res) => {
  if (req.userId) {
    await revokeAllUserTokens(req.userId);
  }

  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
  });

  res.json({
    success: true,
    message: 'Logged out successfully'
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

export const changePassword = catchAsync(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new AppError('Current and new password required', 400);
  }

  const validation = validatePassword(newPassword);
  if (!validation.valid) {
    throw new AppError(validation.errors[0], 400);
  }

  const user = await User.unscoped().findByPk(req.userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 400);
  }

  user.password = newPassword;
  await user.save();

  res.json({
    success: true,
    message: 'Password changed successfully'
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
    attributes: { exclude: ['password', 'refreshToken'] },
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
    attributes: { exclude: ['password', 'refreshToken'] },
    include: [{ model: Camp, as: 'camp', attributes: ['id', 'name'] }]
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
    attributes: { exclude: ['password', 'refreshToken'] },
    include: [{ model: Camp, as: 'camp', attributes: ['id', 'name'] }]
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  // If role or campId changed, revoke tokens to force re-auth
  if (role || campId !== undefined) {
    await revokeAllUserTokens(user.id);
  }

  res.json({
    success: true,
    message: 'User updated successfully',
    data: { user: user.toJSON() }
  });
});

// Password reset request
export const forgotPassword = catchAsync(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new AppError('Email is required', 400);
  }

  const user = await User.findOne({ where: { email: email.toLowerCase() } });
  if (!user) {
    // Don't reveal whether user exists
    return res.json({
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent.'
    });
  }

  // Generate reset token
  const resetToken = jwt.sign(
    { userId: user.id, type: 'password_reset' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '1h' }
  );

  user.resetPasswordToken = resetToken;
  user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  await user.save();

  // Reset token is sent via email (out-of-band). Never return it in the API response.
  res.json({
    success: true,
    message: 'If an account exists with this email, a password reset link has been sent.',
  });
});

// Password reset confirmation
export const resetPassword = catchAsync(async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    throw new AppError('Token and new password are required', 400);
  }

  const validation = validatePassword(newPassword);
  if (!validation.valid) {
    throw new AppError(validation.errors[0], 400);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch (error) {
    throw new AppError('Invalid or expired reset token', 401);
  }

  if (decoded.type !== 'password_reset') {
    throw new AppError('Invalid reset token', 401);
  }

  const user = await User.findOne({
    where: {
      id: decoded.userId,
      resetPasswordToken: token,
      resetPasswordExpires: { [Op.gt]: new Date() }
    }
  });

  if (!user) {
    throw new AppError('Invalid or expired reset token', 401);
  }

  user.password = newPassword;
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  await user.save();

  // Revoke all existing tokens to force re-login
  await revokeAllUserTokens(user.id);

  res.json({
    success: true,
    message: 'Password has been reset successfully. Please log in with your new password.'
  });
});

// Email verification
export const verifyEmail = catchAsync(async (req, res) => {
  const { token } = req.query;

  if (!token) {
    throw new AppError('Verification token is required', 400);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch (error) {
    throw new AppError('Invalid or expired verification token', 401);
  }

  if (decoded.type !== 'email_verification') {
    throw new AppError('Invalid verification token', 401);
  }

  const user = await User.findByPk(decoded.userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  user.emailVerified = true;
  user.emailVerificationToken = null;
  await user.save();

  res.json({
    success: true,
    message: 'Email has been verified successfully.'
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

  // Revoke tokens to force re-auth with new camp context
  await revokeAllUserTokens(user.id);

  res.json({
    success: true,
    message: `Joined camp: ${camp.name}`,
    data: { user: user.toJSON() }
  });
});

// Supabase callback: frontend signs in/up via Supabase Auth, then calls this
// endpoint with the Supabase auth user ID. The backend looks up or creates the
// backend profile (role, camp, etc.), issues a JWT access token, and returns it
// so the frontend can set its local auth state.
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

  // Issue a JWT access token for backend API calls
  const accessToken = signAccessToken(user.id, user.tokenVersion);

  res.json({
    success: true,
    message: 'Profile synced',
    data: {
      user: user.toJSON(),
      accessToken,
    }
  });
});
