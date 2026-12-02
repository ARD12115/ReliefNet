import connectDB from '../server/src/config/db.js';
import { createApp } from '../server/src/app.js';

let appPromise = null;

export default async (req, res) => {
  if (!appPromise) {
    appPromise = (async () => {
      await connectDB();
      return createApp();
    })();
  }
  const app = await appPromise;

  // Restore original URL for Express routing (Vercel rewrites path)
  const originalUrl = req.headers['x-vercel-original-url'];
  if (originalUrl) {
    req.url = originalUrl;
  }

  return app(req, res);
};
