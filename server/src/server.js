import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import createApp from './app.js';
import connectDB from './config/db.js';
import { initializeSocketService } from './services/socket.service.js';
import { startMatchingCron } from './services/matching.service.js';
import { shutdownRateLimiters } from './middleware/rateLimiter.js';
import User from './models/User.js';

const PORT = process.env.PORT || 4000;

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
              emailVerified: true,
            });
            console.log(`${u.role} user seeded: ${u.email}`);
          } else if (!exists.emailVerified) {
            await exists.update({ emailVerified: true });
            console.log(`${u.role} user email verified: ${u.email}`);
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

// Local development server
if (process.env.VERCEL !== '1') {
  const startServer = async () => {
    try {
      const app = await initApp();
      const server = http.createServer(app);
      initializeSocketService(server);
      startMatchingCron();
      server.listen(PORT, () => {
        console.log(`\nServer running on port ${PORT}\nEnvironment: ${process.env.NODE_ENV || 'development'}\nAPI: http://localhost:${PORT}/api\nHealth: http://localhost:${PORT}/health\n`);
      });
      process.on('SIGTERM', () => server.close(() => process.exit(0)));
      process.on('SIGINT', () => server.close(() => process.exit(0)));
    } catch (error) {
      console.error('Failed to start server:', error);
      process.exit(1);
    }
  };
  startServer();
}
