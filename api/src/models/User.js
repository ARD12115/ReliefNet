import bcrypt from 'bcryptjs';
import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  supabaseAuthId: {
    type: DataTypes.UUID,
    unique: true,
    allowNull: true,
    comment: 'Links to Supabase auth.users.id (null for JWT-only users)',
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true,
  },
  password: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Null for Supabase-only users',
  },
  role: {
    type: DataTypes.ENUM('coordinator', 'dispatcher', 'admin'),
    defaultValue: 'coordinator',
  },
  campId: {
    type: DataTypes.UUID,
  },
  phone: {
    type: DataTypes.STRING,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  lastLoginAt: {
    type: DataTypes.DATE,
  },
  tokenVersion: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  emailVerified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  emailVerificationToken: {
    type: DataTypes.TEXT,
  },
  resetPasswordToken: {
    type: DataTypes.TEXT,
  },
  resetPasswordExpires: {
    type: DataTypes.DATE,
  },
  deletedAt: {
    type: DataTypes.DATE,
  },
}, {
  hooks: {
    beforeSave: async (user) => {
      user.updatedAt = new Date();
      if (user.changed('password') && user.password) {
        user.password = await bcrypt.hash(user.password, 12);
      }
    },
    beforeCreate: (user) => {
      user.updatedAt = new Date();
    },
    beforeUpdate: (user) => {
      user.updatedAt = new Date();
    },
  },
  defaultScope: {
    attributes: { exclude: ['password', 'refreshToken'] },
    where: { deletedAt: null },
  },
  indexes: [{ fields: ['email'], unique: true }, { fields: ['supabaseAuthId'], unique: true }, { fields: ['deletedAt'] }],
  paranoid: false,
  timestamps: true,
  updatedAt: 'updatedAt',
  createdAt: 'createdAt',
  deletedAt: 'deletedAt',
});

export default User;
