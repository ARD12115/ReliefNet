import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import createApp from './app.js';
import connectDB from './config/db.js';
import { startMatchingCron } from './services/matching.service.js';

const PORT = process.env.PORT || 4000;

let appPromise = null;

const initApp = async () => {
  if (!appPromise) {
    appPromise = (async () => {
      await connectDB();

      // Note: Demo users are no longer seeded with passwords.
      // Users sign up via Supabase Auth; admins create backend profiles via
      // POST /api/auth/users (linking supabaseAuthId after the user signs up).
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
