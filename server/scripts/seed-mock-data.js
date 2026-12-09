// Seed script for Neon: requests, transfers, users, and analytics-ready data
// Spreads records over the last 6 months so analytics trend charts show data.
// Run: DATABASE_URL=... node scripts/seed-mock-data.js
// Warning: sync({ force: true }) drops and recreates all tables — use on dev/demo DB only.

import dotenv from 'dotenv';
import path from 'path';
const scriptDir = path.dirname(import.meta.url.replace('file:///', ''));
dotenv.config({ path: path.resolve(scriptDir, '../.env') });

import { sequelize } from '../src/config/db.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

import Camp from '../src/models/Camp.js';
import User from '../src/models/User.js';
import InventoryItem from '../src/models/InventoryItem.js';
import Request from '../src/models/Request.js';
import Transfer from '../src/models/Transfer.js';

const random = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomElement = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomDateInRange = (start, end) =>
  new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));

// --- Valid enum values (match models exactly) ---
const CATEGORIES = ['food', 'water', 'medicine', 'shelter', 'other', 'clothing', 'sanitation'];
const UNITS = ['units', 'kg', 'liters', 'boxes', 'packs', 'bottles', 'rolls', 'meters'];
const URGENCIES = ['low', 'medium', 'high', 'critical'];
const REQUEST_STATUSES = ['open', 'partial', 'matched', 'fulfilled', 'cancelled'];
const TRANSFER_STATUSES = ['proposed', 'assigned', 'in_transit', 'delivered', 'cancelled', 'failed'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const ROLES = ['admin', 'coordinator', 'dispatcher'];
const CAMP_STATUSES = ['active', 'inactive', 'full', 'evacuated', 'evacuating'];

const ITEM_BY_CATEGORY = {
  food: ['Rice Bags', 'Wheat Flour', 'Lentils', 'Cooking Oil', 'Sugar'],
  water: ['Drinking Water', 'Water Bottles'],
  medicine: ['Paracetamol', 'Bandages', 'Antiseptic Cream', 'First Aid Kits'],
  shelter: ['Tents', 'Blankets', 'Sleeping Mats'],
  clothing: ['T-Shirts', 'Pants', 'Shoes', 'Socks'],
  sanitation: ['Soap Bars', 'Toothpaste', 'Toothbrushes', 'Sanitary Pads'],
  other: ['Flashlights', 'Batteries', 'Ropes'],
};

const UNIT_BY_CATEGORY = {
  food: 'kg', water: 'liters', medicine: 'boxes', shelter: 'units',
  clothing: 'units', sanitation: 'packs', other: 'units',
};

async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function seed() {
  try {
    await sequelize.authenticate();
    console.log('Connected to Neon database');
    await sequelize.sync({ force: true });
    console.log('Tables synced (force: true)');

    // Clear in dependency order
    await Transfer.destroy({ where: {}, truncate: true });
    await Request.destroy({ where: {}, truncate: true });
    await InventoryItem.destroy({ where: {}, truncate: true });
    await User.destroy({ where: {}, truncate: true });
    await Camp.destroy({ where: {}, truncate: true });
    console.log('Cleared existing data');

    // ============================================
    // 1. Camps (5 camps across India)
    // ============================================
    const campData = [
      { name: 'North Valley Relief Camp', latitude: 12.9716, longitude: 77.5946, address: '123 Valley Road, North Zone', capacity: 500, currentPopulation: 320, contactPerson: 'Rajesh Kumar', contactPhone: '+91-9876543210', contactEmail: 'rajesh@northvalley.org', status: 'active' },
      { name: 'East Coast Camp', latitude: 13.0827, longitude: 80.2707, address: '456 Coastal Road, East Zone', capacity: 300, currentPopulation: 280, contactPerson: 'Priya Sharma', contactPhone: '+91-9876543211', contactEmail: 'priya@eastcoast.org', status: 'active' },
      { name: 'West Hills Camp', latitude: 12.9351, longitude: 77.5891, address: '789 Hill View Road, West Zone', capacity: 400, currentPopulation: 400, contactPerson: 'Amit Singh', contactPhone: '+91-9876543212', contactEmail: 'amit@westhills.org', status: 'full' },
      { name: 'South Lake Camp', latitude: 12.8952, longitude: 77.6358, address: '321 Lake View Road, South Zone', capacity: 350, currentPopulation: 150, contactPerson: 'Sunita Rao', contactPhone: '+91-9876543213', contactEmail: 'sunita@southlake.org', status: 'active' },
      { name: 'Central Transit Camp', latitude: 12.9698, longitude: 77.7060, address: '556 Central Road, Central Zone', capacity: 200, currentPopulation: 50, contactPerson: 'Vikram Patel', contactPhone: '+91-9876543214', contactEmail: 'vikram@central.org', status: 'evacuated' },
    ];

    const camps = [];
    for (const data of campData) {
      const camp = await Camp.create(data);
      camps.push(camp);
      console.log(`Created camp: ${camp.name}`);
    }

    // ============================================
    // 2. Users
    // ============================================
    const users = [];
    const userData = [
      { name: 'Admin User', email: 'admin@reliefnet.org', role: 'admin', password: 'AdminPass123!', campId: null },
      { name: 'Super Admin', email: 'super@reliefnet.org', role: 'admin', password: 'AdminPass123!', campId: null },
      { name: 'Rajesh Kumar', email: 'rajesh@reliefnet.org', role: 'coordinator', password: 'CoordPass123!', campId: camps[0].id },
      { name: 'Priya Sharma', email: 'priya@reliefnet.org', role: 'coordinator', password: 'CoordPass123!', campId: camps[1].id },
      { name: 'Amit Singh', email: 'amit@reliefnet.org', role: 'coordinator', password: 'CoordPass123!', campId: camps[2].id },
      { name: 'Sunita Rao', email: 'sunita@reliefnet.org', role: 'coordinator', password: 'CoordPass123!', campId: camps[3].id },
      { name: 'Vikram Patel', email: 'vikram@reliefnet.org', role: 'dispatcher', password: 'DispatchPass123!', campId: camps[0].id },
      { name: 'Lakshmi Devi', email: 'lakshmi@reliefnet.org', role: 'dispatcher', password: 'DispatchPass123!', campId: camps[1].id },
    ];

    for (const data of userData) {
      const user = await User.create({
        name: data.name, email: data.email, password: await hashPassword(data.password),
        role: data.role, campId: data.campId, phone: `+91-9${random(100000000, 999999999)}`,
        isActive: true, emailVerified: true, lastLoginAt: new Date(), tokenVersion: 0,
      });
      users.push(user);
      console.log(`Created user: ${user.name} (${user.role})`);
    }

    // ============================================
    // 3. Inventory items (per camp, per category)
    // ============================================
    const inventoryItems = [];
    for (const camp of camps) {
      for (const category of CATEGORIES) {
        const items = ITEM_BY_CATEGORY[category];
        const numItems = random(2, items.length);
        const selected = items.slice(0, numItems);
        for (const itemName of selected) {
          const quantity = random(50, 2000);
          const item = await InventoryItem.create({
            campId: camp.id, category, itemName,
            quantity, reservedQuantity: random(0, Math.floor(quantity * 0.3)),
            unit: UNIT_BY_CATEGORY[category], minimumThreshold: random(10, 50),
            batchNumber: `BATCH-${random(1000, 9999)}`,
            lastUpdatedBy: users[random(0, users.length - 1)].id,
          });
          inventoryItems.push(item);
        }
      }
    }
    console.log(`Created ${inventoryItems.length} inventory items`);

    // ============================================
    // 4. Requests (spread over last 6 months for analytics trends)
    // ============================================
    const sixMonthsAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    const now = new Date();
    const requests = [];

    for (const camp of camps) {
      const coordinator = users.find(u => u.role === 'coordinator' && u.campId === camp.id) || users[0];
      const numRequests = random(4, 10);

      for (let i = 0; i < numRequests; i++) {
        const category = randomElement(CATEGORIES);
        const itemName = randomElement(ITEM_BY_CATEGORY[category]);
        const quantityNeeded = random(10, 200);
        const quantityFulfilled = random(0, quantityNeeded);
        const urgency = randomElement(URGENCIES);
        const status = quantityFulfilled >= quantityNeeded ? 'fulfilled'
          : quantityFulfilled > 0 ? 'partial' : randomElement(['open', 'open', 'cancelled']);
        const createdAt = randomDateInRange(sixMonthsAgo, now);

        const request = await Request.create({
          campId: camp.id, category, itemName, quantityNeeded, quantityFulfilled,
          unit: UNIT_BY_CATEGORY[category], urgency, status,
          description: `Urgent need for ${itemName} at ${camp.name}`,
          requestedBy: coordinator.id,
          fulfilledAt: quantityFulfilled >= quantityNeeded
            ? randomDateInRange(createdAt, now) : null,
        }, { fields: ['campId', 'category', 'itemName', 'quantityNeeded', 'quantityFulfilled', 'unit', 'urgency', 'status', 'description', 'requestedBy', 'fulfilledAt', 'createdAt', 'updatedAt'] });
        // Override createdAt to be in the past for trend data
        await request.update({ createdAt }, { fields: ['createdAt'] });
        requests.push(request);
      }
    }
    console.log(`Created ${requests.length} requests`);

    // ============================================
    // 5. Transfers (spread over last 6 months)
    // ============================================
    const transfers = [];
    for (let i = 0; i < 20; i++) {
      const fromCamp = randomElement(camps);
      let toCamp = randomElement(camps);
      while (toCamp.id === fromCamp.id) toCamp = randomElement(camps);

      const category = randomElement(CATEGORIES);
      const quantity = random(10, 300);
      const status = randomElement(TRANSFER_STATUSES);
      const priority = randomElement(PRIORITIES);
      const createdAt = randomDateInRange(sixMonthsAgo, now);
      const dispatcher = users.find(u => u.role === 'dispatcher') || users[0];

      const transfer = await Transfer.create({
        fromCampId: fromCamp.id, toCampId: toCamp.id,
        requestId: randomElement(requests)?.id || null,
        itemName: category === 'food' ? 'Rice Bags' : 'Medical Supplies',
        category, quantity, unit: UNIT_BY_CATEGORY[category],
        routeDistanceKm: random(5, 150), routeDurationMinutes: random(30, 600),
        routingSource: 'haversine', status, priority,
        assignedTo: status === 'assigned' || status === 'in_transit' || status === 'delivered' ? dispatcher.id : null,
        createdBy: users[0].id,
      }, { fields: ['fromCampId', 'toCampId', 'requestId', 'itemName', 'category', 'quantity', 'unit', 'routeDistanceKm', 'routeDurationMinutes', 'routingSource', 'status', 'priority', 'assignedTo', 'createdBy', 'createdAt', 'updatedAt'] });
      await transfer.update({ createdAt }, { fields: ['createdAt'] });

      // Set deliveredAt for delivered transfers
      if (status === 'delivered') {
        await transfer.update({ deliveredAt: randomDateInRange(createdAt, now) }, { fields: ['deliveredAt'] });
      }
      transfers.push(transfer);
    }
    console.log(`Created ${transfers.length} transfers`);

    // ============================================
    // Summary
    // ============================================
    console.log('\n=== SEEDING COMPLETE ===');
    console.log(`Camps: ${camps.length}`);
    console.log(`Users: ${users.length}`);
    console.log(`Inventory Items: ${inventoryItems.length}`);
    console.log(`Requests: ${requests.length}`);
    console.log(`Transfers: ${transfers.length}`);
    console.log('\n=== TEST CREDENTIALS ===');
    console.log('Admin:          admin@reliefnet.org / AdminPass123!');
    console.log('Coordinator:    rajesh@reliefnet.org / CoordPass123!');
    console.log('Coordinator:    priya@reliefnet.org / CoordPass123!');
    console.log('Dispatcher:     vikram@reliefnet.org / DispatchPass123!');
    console.log('Dispatcher:     lakshmi@reliefnet.org / DispatchPass123!');
    console.log('\nData is spread over the last 6 months for analytics trend charts.');
    await sequelize.close();
  } catch (error) {
    console.error('Seeding failed:', error);
    await sequelize.close();
    process.exit(1);
  }
}

seed();
