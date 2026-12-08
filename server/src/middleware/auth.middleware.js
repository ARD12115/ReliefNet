import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import '../models/associations.js';

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. No token provided.'
      });
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    let user;

    // Try backend JWT first (signed with JWT_SECRET, payload {userId, tokenVersion})
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      user = await User.findByPk(decoded.userId);
    } catch (err) {
      // Fall through to Supabase JWT below
    }

    if (!user) {
      // Try Supabase JWT (signed with SUPABASE_JWT_SECRET, payload {sub})
      decoded = jwt.verify(token, process.env.SUPABASE_JWT_SECRET, {
        algorithms: ['HS256'],
        audience: 'authenticated',
      });
      user = await User.findOne({ where: { supabaseAuthId: decoded.sub } });

      if (!user) {
        // Auto-create backend profile from Supabase JWT claims
        user = await User.create({
          supabaseAuthId: decoded.sub,
          email: decoded.email,
          name: decoded.user_metadata?.name || decoded.email || 'User',
          role: decoded.user_metadata?.role || 'coordinator',
          campId: decoded.user_metadata?.campId || null,
          isActive: true,
        });
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User is deactivated.'
      });
    }

    req.user = user;
    req.userId = user.id;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired. Please refresh.'
      });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token.'
      });
    }
    console.error('Auth middleware error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication error.'
    });
  }
};

export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions for this action.'
      });
    }

    next();
  };
};

export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.SUPABASE_JWT_SECRET, {
      algorithms: ['HS256'],
      audience: 'authenticated',
    });

    let user = await User.findOne({ where: { supabaseAuthId: decoded.sub } });

    if (user && user.isActive) {
      req.user = user;
      req.userId = user.id;
    }
    next();
  } catch (error) {
    return next();
  }
};