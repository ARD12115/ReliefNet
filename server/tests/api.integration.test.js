// Set test environment variables BEFORE importing modules
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/reliefnet_test';
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-for-testing-only';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-key-for-testing-only';
process.env.OSRM_URL = process.env.OSRM_URL || 'http://localhost:5000';
process.env.REDIS_REQUIRED = 'false';

import bcrypt from 'bcryptjs';
import request from 'supertest';

// Use dynamic import to ensure env vars are set before module loading
let createApp;
let sequelize;
let User, Camp, InventoryItem, Request, Transfer;
let app;
let authToken;
let campId;
let inventoryItemId;
let requestId;
let transferId;

beforeAll(async () => {
  const appModule = await import('../src/app.js');
  const dbModule = await import('../src/config/db.js');
  const modelsModule = await import('../src/models/index.js');
  
  createApp = appModule.default;
  sequelize = dbModule.sequelize;
  ({ User, Camp, InventoryItem, Request, Transfer } = modelsModule);
  
  app = await createApp();
  try {
    await sequelize.authenticate();
    await sequelize.sync({ force: true });
  } catch (error) {
    console.error('⚠️ Database unavailable for tests:', error.message);
    console.error('⚠️ Integration tests will be skipped until DB is running.');
    process.exit(1);
  }
});

afterAll(async () => {
  await sequelize.close();
});

describe('Auth API', () => {
  it('should register a new user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test Coordinator',
        email: 'coordinator@test.org',
        password: 'SecurePass123!',
        role: 'coordinator',
        campId: campId
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
  });

  it('should login and return access token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'coordinator@test.org',
        password: 'SecurePass123!'
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    authToken = res.body.data.accessToken;
  });

  it('should get current user', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('should reject coordinator accessing dispatchers list', async () => {
    const res = await request(app)
      .get('/api/auth/dispatchers')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('should allow admin to list dispatchers', async () => {
    // Create admin directly (public registration coerces non-coordinator roles to coordinator)
    await User.create({
      name: 'Test Admin',
      email: 'admin@test.org',
      password: 'SecurePass123!',
      role: 'admin',
    });

    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@test.org',
        password: 'SecurePass123!',
      });
    const adminToken = adminRes.body.data.accessToken;

    const res = await request(app)
      .get('/api/auth/dispatchers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.dispatchers)).toBe(true);
  });
});

describe('Camp API', () => {
  it('should create a camp', async () => {
    const res = await request(app)
      .post('/api/camps')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Test Relief Camp',
        location: { lat: 12.9716, lng: 77.5946 },
        capacity: 500,
        contactPerson: 'Test Person',
        contactPhone: '+1234567890'
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    campId = res.body.data.camp.id;
  });

  it('should list camps', async () => {
    const res = await request(app)
      .get('/api/camps')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.camps)).toBe(true);
  });

  it('should get camp stats', async () => {
    const res = await request(app)
      .get(`/api/camps/${campId}/stats`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

describe('Inventory API', () => {
  it('should create an inventory item', async () => {
    const res = await request(app)
      .post('/api/inventory')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        campId,
        category: 'food',
        itemName: 'Rice bags',
        quantity: 100,
        unit: 'packs',
        minimumThreshold: 20
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    inventoryItemId = res.body.data.item.id;
  });

  it('should list inventory items', async () => {
    const res = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.items)).toBe(true);
  });

  it('should get inventory summary', async () => {
    const res = await request(app)
      .get('/api/inventory/summary')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

describe('Request API', () => {
  it('should create a request', async () => {
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        campId,
        category: 'food',
        itemName: 'Rice bags',
        quantityNeeded: 50,
        urgency: 'high'
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    requestId = res.body.data.request.id;
  });

  it('should list requests', async () => {
    const res = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.requests)).toBe(true);
  });
});

describe('Transfer API', () => {
  it('should create a manual transfer', async () => {
    // Create a second camp as destination
    const destRes = await request(app)
      .post('/api/camps')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Destination Camp',
        location: { lat: 13.0827, lng: 80.2707 },
        capacity: 300
      });
    const destCampId = destRes.body.data.camp.id;

    const res = await request(app)
      .post('/api/transfers/manual')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        fromCampId: campId,
        toCampId: destCampId,
        itemName: 'Rice bags',
        category: 'food',
        quantity: 30,
        unit: 'packs',
        priority: 'high'
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    transferId = res.body.data.transfer.id;
  });

  it('should list transfers', async () => {
    const res = await request(app)
      .get('/api/transfers')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.transfers)).toBe(true);
  });

  it('should get transfer stats', async () => {
    const res = await request(app)
      .get('/api/transfers/stats')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
