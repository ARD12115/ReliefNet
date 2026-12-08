// Seed script for Neon database - generates mock data for all tables
import { DataTypes } from 'sequelize';
import { sequelize } from '../src/config/db.js';
import bcrypt from 'bcryptjs';

// Load environment variables
import dotenv from 'dotenv';
try {
  dotenv.config({ path: new URL('../.env', import.meta.url).pathname });
  console.log('DEBUG dotenv loaded, DATABASE_URL:', process.env.DATABASE_URL);
} catch(e) {
  console.log('DEBUG dotenv error:', e.message);
}
console.log('DEBUG DATABASE_URL:', process.env.DATABASE_URL);

// Import models
import User from '../src/models/User.js';
import Camp from '../src/models/Camp.js';
import InventoryItem from '../src/models/InventoryItem.js';
import Request from '../src/models/Request.js';
import Transfer from '../src/models/Transfer.js';
import CampMembership from '../src/models/CampMembership.js';
import InventoryHistory from '../src/models/InventoryHistory.js';
import UserSession from '../src/models/UserSession.js';

// Random helper
const random = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomElement = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomDate = (start, end) => new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));

// Categories and units from models
const CATEGORIES = ['food', 'water', 'medicine', 'shelter', 'other', 'clothing', 'sanitation'];
const UNITS = ['units', 'kg', 'liters', 'boxes', 'packs', 'bottles', 'rolls', 'meters'];
const URGENCIES = ['low', 'medium', 'high', 'critical'];
const STATUSES = ['open', 'partial', 'matched', 'fulfilled', 'cancelled'];
const TRANSFER_STATUSES = ['proposed', 'assigned', 'in_transit', 'delivered', 'cancelled', 'failed'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const ACTIONS = ['create', 'update', 'delete', 'transfer_in', 'transfer_out', 'adjust'];
const ROLES = ['coordinator', 'dispatcher', 'admin'];
const CAMP_STATUSES = ['active', 'inactive', 'full', 'evacuated', 'evacuating'];

// Helper to hash password
async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function seed() {
  try {
    await sequelize.authenticate();
    console.log('Connected to Neon database')
    await sequelize.sync({ force: true })
    console.log('Tables synced');
    
    // Clear existing data (in reverse order of dependencies)
    await UserSession.destroy({ where: {}, truncate: true });
    await InventoryHistory.destroy({ where: {}, truncate: true });
    await CampMembership.destroy({ where: {}, truncate: true });
    await Transfer.destroy({ where: {}, truncate: true });
    await Request.destroy({ where: {}, truncate: true });
    await InventoryItem.destroy({ where: {}, truncate: true });
    await User.destroy({ where: {}, truncate: true });
    await Camp.destroy({ where: {}, truncate: true });
    
    console.log('Cleared existing data');

    // ============================================
    // 1. Create Camps (4 camps)
    // ============================================
    const camps = [];
    const campData = [
      {
        name: 'North Valley Relief Camp',
        latitude: 12.9716,
        longitude: 77.5946,
        address: '123 Valley Road, North Zone',
        capacity: 500,
        currentPopulation: 320,
        contactPerson: 'Rajesh Kumar',
        contactPhone: '+91-9876543210',
        contactEmail: 'rajesh@northvalley.org',
        status: 'active'
      },
      {
        name: 'East Coast Camp',
        latitude: 13.0827,
        longitude: 80.2707,
        address: '456 Coastal Road, East Zone',
        capacity: 300,
        currentPopulation: 280,
        contactPerson: 'Priya Sharma',
        contactPhone: '+91-9876543211',
        contactEmail: 'priya@eastcoast.org',
        status: 'active'
      },
      {
        name: 'West Hills Camp',
        latitude: 12.9351,
        longitude: 77.5891,
        address: '789 Hill View Road, West Zone',
        capacity: 400,
        currentPopulation: 400,
        contactPerson: 'Amit Singh',
        contactPhone: '+91-9876543212',
        contactEmail: 'amit@westhills.org',
        status: 'full'
      },
      {
        name: 'South Lake Camp',
        latitude: 12.8952,
        longitude: 77.6358,
        address: '321 Lake View Road, South Zone',
        capacity: 350,
        currentPopulation: 150,
        contactPerson: 'Sunita Rao',
        contactPhone: '+91-9876543213',
        contactEmail: 'sunita@southlake.org',
        status: 'active'
      },
      {
        name: 'Central Transit Camp',
        latitude: 12.9698,
        longitude: 77.7060,
        address: '556 Central Road, Central Zone',
        capacity: 200,
        currentPopulation: 50,
        contactPerson: 'Vikram Patel',
        contactPhone: '+91-9876543214',
        contactEmail: 'vikram@central.org',
        status: 'evacuated'
      }
    ];

    for (const data of campData) {
      const camp = await Camp.create(data);
      camps.push(camp);
      console.log(`Created camp: ${camp.name}`);
    }

    // ============================================
    // 2. Create Users (8 users - mix of roles)
    // ============================================
    const users = [];
    const userData = [
      // Admins
      { name: 'Admin User', email: 'admin@reliefnet.org', role: 'admin', password: 'AdminPass123!', campId: null },
      { name: 'Super Admin', email: 'super@reliefnet.org', role: 'admin', password: 'AdminPass123!', campId: null },
      
      // Coordinators (one per camp)
      { name: 'Rajesh Kumar', email: 'rajesh@reliefnet.org', role: 'coordinator', password: 'CoordPass123!', campId: camps[0].id },
      { name: 'Priya Sharma', email: 'priya@reliefnet.org', role: 'coordinator', password: 'CoordPass123!', campId: camps[1].id },
      { name: 'Amit Singh', email: 'amit@reliefnet.org', role: 'coordinator', password: 'CoordPass123!', campId: camps[2].id },
      { name: 'Sunita Rao', email: 'sunita@reliefnet.org', role: 'coordinator', password: 'CoordPass123!', campId: camps[3].id },
      
      // Dispatchers
      { name: 'Vikram Patel', email: 'vikram@reliefnet.org', role: 'dispatcher', password: 'DispatchPass123!', campId: camps[0].id },
      { name: 'Lakshmi Devi', email: 'lakshmi@reliefnet.org', role: 'dispatcher', password: 'DispatchPass123!', campId: camps[1].id },
    ];

    for (const data of userData) {
      const hashedPassword = await hashPassword(data.password);
      const user = await User.create({
        name: data.name,
        email: data.email,
        password: hashedPassword,
        role: data.role,
        campId: data.campId,
        phone: `+91-9${random(100000000, 999999999)}`,
        isActive: true,
        emailVerified: true,
        lastLoginAt: new Date(),
        tokenVersion: 0,
      });
      users.push(user);
      console.log(`Created user: ${user.name} (${user.role})`);
    }

    // ============================================
    // 3. Create Inventory Items for each camp
    // ============================================
    const inventoryItems = [];
    const inventoryData = {
      food: [
        { itemName: 'Rice Bags', unit: 'kg', minQty: 500, maxQty: 2000 },
        { itemName: 'Wheat Flour', unit: 'kg', minQty: 300, maxQty: 1500 },
        { itemName: 'Lentils', unit: 'kg', minQty: 200, maxQty: 1000 },
        { itemName: 'Cooking Oil', unit: 'liters', minQty: 100, maxQty: 500 },
        { itemName: 'Sugar', unit: 'kg', minQty: 100, maxQty: 800 },
      ],
      water: [
        { itemName: 'Drinking Water', unit: 'liters', minQty: 1000, maxQty: 5000 },
        { itemName: 'Water Bottles', unit: 'bottles', minQty: 500, maxQty: 3000 },
      ],
      medicine: [
        { itemName: 'Paracetamol', unit: 'boxes', minQty: 100, maxQty: 500 },
        { itemName: 'Bandages', unit: 'packs', minQty: 200, maxQty: 1000 },
        { itemName: 'Antiseptic Cream', unit: 'bottles', minQty: 50, maxQty: 200 },
        { itemName: 'First Aid Kits', unit: 'units', minQty: 30, maxQty: 100 },
      ],
      shelter: [
        { itemName: 'Tents', unit: 'units', minQty: 10, maxQty: 50 },
        { itemName: 'Blankets', unit: 'units', minQty: 100, maxQty: 500 },
        { itemName: 'Sleeping Mats', unit: 'units', minQty: 50, maxQty: 300 },
      ],
      clothing: [
        { itemName: 'T-Shirts', unit: 'units', minQty: 50, maxQty: 300 },
        { itemName: 'Pants', unit: 'units', minQty: 50, maxQty: 200 },
        { itemName: 'Shoes', unit: 'units', minQty: 30, maxQty: 150 },
        { itemName: 'Socks', unit: 'packs', minQty: 100, maxQty: 500 },
      ],
      sanitation: [
        { itemName: 'Soap Bars', unit: 'units', minQty: 200, maxQty: 1000 },
        { itemName: 'Toothpaste', unit: 'units', minQty: 100, maxQty: 500 },
        { itemName: 'Toothbrushes', unit: 'units', minQty: 100, maxQty: 500 },
        { itemName: 'Sanitary Pads', unit: 'packs', minQty: 50, maxQty: 300 },
      ],
      other: [
        { itemName: 'Flashlights', unit: 'units', minQty: 20, maxQty: 100 },
        { itemName: 'Batteries', unit: 'units', minQty: 100, maxQty: 500 },
        { itemName: 'Ropes', unit: 'meters', minQty: 50, maxQty: 200 },
      ],
    };

    for (const camp of camps) {
      for (const category of CATEGORIES) {
        const items = inventoryData[category] || [];
        const numItems = random(2, items.length);
        const selectedItems = items.slice(0, numItems);
        
        for (const itemData of selectedItems) {
          const quantity = random(itemData.minQty, itemData.maxQty);
          const reservedQuantity = random(0, Math.floor(quantity * 0.3));
          const minimumThreshold = random(10, 50);
          
          const item = await InventoryItem.create({
            campId: camp.id,
            category,
            itemName: itemData.itemName,
            quantity,
            reservedQuantity,
            unit: itemData.unit,
            minimumThreshold,
            expiryDate: random(0, 1) === 0 ? null : new Date(Date.now() + random(30, 365) * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            batchNumber: `BATCH-${random(1000, 9999)}`,
            notes: random(0, 1) === 0 ? null : 'Stock received from supplier',
            lastUpdatedBy: users[random(0, users.length - 1)].id,
          });
          inventoryItems.push(item);
        }
      }
    }
    console.log(`Created ${inventoryItems.length} inventory items`);

    // ============================================
    // 4. Create Requests
    // ============================================
    const requests = [];
    for (const camp of camps) {
      const numRequests = random(3, 8);
      for (let i = 0; i < numRequests; i++) {
        const category = randomElement(CATEGORIES);
        const itemName = category === 'food' ? 'Rice Bags' : category === 'water' ? 'Drinking Water' : category === 'medicine' ? 'Paracetamol' : 'Tents';
        const quantityNeeded = random(10, 100);
        const quantityFulfilled = random(0, quantityNeeded);
        const urgency = randomElement(URGENCIES);
        const status = quantityFulfilled >= quantityNeeded ? 'fulfilled' : quantityFulfilled > 0 ? 'partial' : 'open';
        
        const request = await Request.create({
          campId: camp.id,
          category,
          itemName,
          quantityNeeded,
          quantityFulfilled,
          unit: randomElement(UNITS),
          urgency,
          status,
          description: `Urgent need for ${itemName} in ${camp.name}`,
          requestedBy: users.find(u => u.role === 'coordinator' && u.campId === camp.id)?.id || users[0].id,
          fulfilledAt: quantityFulfilled >= quantityNeeded ? new Date(Date.now() - random(1, 7) * 24 * 60 * 60 * 1000) : null,
        });
        requests.push(request);
      }
    }
    console.log(`Created ${requests.length} requests`);

    // ============================================
    // 5. Create Transfers between camps
    // ============================================
    const transfers = [];
    for (let i = 0; i < 15; i++) {
      const fromCamp = randomElement(camps);
      let toCamp = randomElement(camps);
      while (toCamp.id === fromCamp.id) {
        toCamp = randomElement(camps);
      }
      
      const category = randomElement(CATEGORIES);
      const quantity = random(10, 200);
      const routeDistanceKm = random(5, 100);
      const routeDurationMinutes = random(30, 300);
      
      const transfer = await Transfer.create({
        fromCampId: fromCamp.id,
        toCampId: toCamp.id,
        requestId: randomElement(requests)?.id || null,
        itemName: category === 'food' ? 'Rice Bags' : 'Medical Supplies',
        category,
        quantity,
        unit: randomElement(UNITS),
        routeDistanceKm,
        routeDurationMinutes,
        routeGeometry: null,
        routingSource: 'osrm',
        status: randomElement(TRANSFER_STATUSES),
        priority: randomElement(PRIORITIES),
        assignedTo: users.find(u => u.role === 'dispatcher')?.id || null,
        createdBy: users[0].id,
      });
      transfers.push(transfer);
    }
    console.log(`Created ${transfers.length} transfers`);

    // ============================================
    // 6. Create Camp Memberships
    // ============================================
    const memberships = [];
    for (const user of users) {
      if (user.campId) {
        const membership = await CampMembership.create({
          userId: user.id,
          campId: user.campId,
          roleAtCamp: user.role === 'admin' ? 'admin' : user.role,
          startedAt: new Date(Date.now() - random(1, 30) * 24 * 60 * 60 * 1000),
        });
        memberships.push(membership);
      }
    }
    console.log(`Created ${memberships.length} camp memberships`);

    // ============================================
    // 7. Create Inventory History
    // ============================================
    const inventoryHistories = [];
    for (const item of inventoryItems) {
      // Create 1-3 history entries per item
      const numHistory = random(1, 3);
      let currentQuantity = item.quantity;
      for (let i = 0; i < numHistory; i++) {
        const action = randomElement(ACTIONS);
        const previousQuantity = currentQuantity;
        let newQuantity;
        
        if (action === 'transfer_out' || action === 'adjust') {
          newQuantity = Math.max(0, currentQuantity - random(1, currentQuantity));
        } else if (action === 'transfer_in') {
          newQuantity = currentQuantity + random(1, 100);
        } else {
          newQuantity = currentQuantity;
        }
        
        const history = await InventoryHistory.create({
          inventoryItemId: item.id,
          campId: item.campId,
          category: item.category,
          itemName: item.itemName,
          action,
          previousQuantity,
          newQuantity,
          quantityChange: newQuantity - previousQuantity,
          unit: item.unit,
          relatedTransferId: randomElement(transfers)?.id || null,
          performedBy: users[random(0, users.length - 1)].id,
          notes: random(0, 1) === 0 ? null : 'Stock adjustment',
        });
        inventoryHistories.push(history);
        currentQuantity = newQuantity;
      }
    }
    console.log(`Created ${inventoryHistories.length} inventory history records`);

    // ============================================
    // 8. Create User Sessions
    // ============================================
    const sessions = [];
    for (const user of users) {
      const session = await UserSession.create({
        userId: user.id,
        deviceFingerprint: `fp_${random(100000, 999999)}`,
        ipAddress: `192.168.1.${random(1, 255)}`,
        refreshTokenHash: await hashPassword('refresh_token_' + user.id),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        lastUsedAt: new Date(),
      });
      sessions.push(session);
    }
    console.log(`Created ${sessions.length} user sessions`);

    // ============================================
    // Summary
    // ============================================
    console.log('\n=== SEEDING COMPLETE ===');
    console.log(`Camps: ${camps.length}`);
    console.log(`Users: ${users.length}`);
    console.log(`Inventory Items: ${inventoryItems.length}`);
    console.log(`Requests: ${requests.length}`);
    console.log(`Transfers: ${transfers.length}`);
    console.log(`Camp Memberships: ${memberships.length}`);
    console.log(`Inventory History: ${inventoryHistories.length}`);
    console.log(`User Sessions: ${sessions.length}`);
    
    console.log('\n=== TEST CREDENTIALS ===');
    console.log('Admin: admin@reliefnet.org / AdminPass123!');
    console.log('Coordinator: rajesh@reliefnet.org / CoordPass123!');
    console.log('Dispatcher: vikram@reliefnet.org / DispatchPass123!');
    
    await sequelize.close();
    console.log('\nDatabase connection closed');
    
  } catch (error) {
    console.error('Seeding failed:', error);
    await sequelize.close();
    process.exit(1);
  }
}

seed();