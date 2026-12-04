import dotenv from 'dotenv';
dotenv.config({ path: '../server/.env' });

import createApp from '../server/src/app.js';
import connectDB from '../server/src/config/db.js';
import User from '../server/src/models/User.js';

let appPromise = null;

const initApp = async () => {
  if (!appPromise) {
    appPromise = (async () => {
      await connectDB();

      // Seed demo users if SEED_ADMIN=true
      if (process.env.SEED_ADMIN === 'true') {
        const demoUsers = [
          { name: 'Admin', email: 'admin@reliefnet.org', role: 'admin', envPass: 'ADMIN_PASSWORD', defaultPass: 'admin123' },
          { name: 'Dispatcher', email: 'dispatcher@reliefnet.org', role: 'dispatcher', envPass: 'DISPATCHER_PASSWORD', defaultPass: 'dispatcher123' },
          { name: 'Coordinator', email: 'coordinator@reliefnet.org', role: 'coordinator', envPass: 'COORDINATOR_PASSWORD', defaultPass: 'coordinator123' },
        ];
        for (const u of demoUsers) {
          const exists = await User.findOne({ where: { role: u.role } });
          if (!exists) {
            await User.create({
              name: u.name,
              email: u.email,
              password: process.env[u.envPass] || u.defaultPass,
              role: u.role,
              campId: null,
              phone: '',
              isActive: true,
            });
            console.log(`${u.role} user seeded: ${u.email}`);
          }
        }
      }
      return createApp();
    })();
  }
  return appPromise;
};

// Vercel serverless handler
export default async (req, res) => {
  const app = await initApp();

  // Restore original URL for Express routing (Vercel rewrites path)
  const originalUrl = req.headers['x-vercel-original-url'];
  if (originalUrl) {
    req.url = originalUrl;
  }

  return app(req, res);
};
