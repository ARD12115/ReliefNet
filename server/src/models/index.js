import { sequelize } from '../config/db.js';
import User from './User.js';
import Camp from './Camp.js';
import InventoryItem from './InventoryItem.js';
import Request from './Request.js';
import Transfer from './Transfer.js';
import InventoryHistory from './InventoryHistory.js';
import UserSession from './UserSession.js';
import CampMembership from './CampMembership.js';

// Associations defined in associations.js with guards to prevent duplicate registration
import '../models/associations.js';

// Unique associations not in associations.js (different aliases)
User.hasMany(InventoryItem, { foreignKey: 'lastUpdatedBy', as: 'updatedItems' });
User.hasMany(Request, { foreignKey: 'requestedBy', as: 'requests' });
User.hasMany(Transfer, { foreignKey: 'assignedTo', as: 'assignedTransfers' });
User.hasMany(Transfer, { foreignKey: 'createdBy', as: 'createdTransfers' });

// UserSession associations
User.hasMany(UserSession, { foreignKey: 'userId', as: 'sessions' });
UserSession.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// CampMembership associations
User.hasMany(CampMembership, { foreignKey: 'userId', as: 'campMemberships' });
CampMembership.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Camp.hasMany(CampMembership, { foreignKey: 'campId', as: 'members' });

// InventoryHistory associations
InventoryItem.hasMany(InventoryHistory, { foreignKey: 'inventoryItemId', as: 'history' });
User.hasMany(InventoryHistory, { foreignKey: 'performedBy', as: 'performedInventoryActions' });

export {
  sequelize,
  User,
  Camp,
  InventoryItem,
  InventoryHistory,
  Request,
  Transfer,
  UserSession,
  CampMembership,
};
