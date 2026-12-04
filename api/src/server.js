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

const startServer = async () => {
  try {
    // Connect to PostgreSQL
    await connectDB();

    // Seed demo users if SEED_ADMIN=true and no user of that role exists
    // WARNING: Set SEED_ADMIN=false and strong passwords via env vars in production.
    //   ADMIN_PASSWORD, DISPATCHER_PASSWORD, COORDINATOR_PASSWORD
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
          console.log(`${u.role} user seeded: ${u.email} / ${process.env[u.envPass] ? '[set via env]' : u.defaultPass}`);
        }
      }
    }
    // Create Express app (initializes rate limiters with Redis)
    const app = await createApp();

    // Create HTTP server
    const server = http.createServer(app);

    // Initialize Socket.IO
    initializeSocketService(server);

    // Start matching cron job
    startMatchingCron();

    // Start listening
    server.listen(PORT, () => {
      console.log(`
╔══════════════════════════════════════════════════════════════╗
║                    ReliefNet Server                          ║
║                   Aid, precisely delivered                   ║
╠══════════════════════════════════════════════════════════════╣
║  Server running on port ${PORT}                                 ║
║  Environment: ${process.env.NODE_ENV || 'development'}                              ║
║  API: http://localhost:${PORT}/api                              ║
║  Health: http://localhost:${PORT}/health                        ║
╚══════════════════════════════════════════════════════════════╝
      `);
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        console.log('HTTP server closed');
        await shutdownRateLimiters();
        console.log('Rate limiters shut down');
        process.exit(0);
      });

      // Force close after 10 seconds
      setTimeout(() => {
        console.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
