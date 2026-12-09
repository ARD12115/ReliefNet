import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { isIP } from 'node:net';

const WINDOW_15M = 15 * 60 * 1000;
const WINDOW_1H = 60 * 60 * 1000;

const getRateLimitKey = (req) => {
  const vercelIp = process.env.VERCEL === '1' ? req.headers['x-real-ip'] : undefined;
  const socketIp = req.socket?.remoteAddress;
  const clientIp = [vercelIp, socketIp].find((value) => typeof value === 'string' && isIP(value.trim()));
  return clientIp ? ipKeyGenerator(clientIp.trim(), 56) : 'unknown';
};

const baseConfig = {
  keyGenerator: getRateLimitKey,
  standardHeaders: true,
  legacyHeaders: false,
};

let authRateLimiterImpl;
export const authRateLimiter = (req, res, next) => {
  if (!authRateLimiterImpl) return next(new Error('Rate limiters are not initialized'));
  return authRateLimiterImpl(req, res, next);
};
export let apiRateLimiter;
let strictRateLimiterImpl;
export const strictRateLimiter = (req, res, next) => {
  if (!strictRateLimiterImpl) return next(new Error('Rate limiters are not initialized'));
  return strictRateLimiterImpl(req, res, next);
};

const rateLimitHandler = (windowMs) => (req, res) => {
  res.status(429).set('Retry-After', String(Math.ceil(windowMs / 1000))).json({
    success: false,
    message: 'Too many requests. Please try again later.',
  });
};

export const initializeRateLimiters = async () => {
  // Try Redis quickly; fall back to in-memory store without blocking startup.
  let redisStore;
  try {
    const { RedisStore } = await import('rate-limit-redis');
    const { createClient } = await import('redis');
    const client = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
    client.on('error', (err) => console.warn('Rate limiter Redis error:', err.message));
    await Promise.race([client.connect(), new Promise((_, rej) => setTimeout(() => rej(new Error('redis timeout')), 2000))]);
    redisStore = new RedisStore({ sendCommand: (...args) => client.sendCommand(args), prefix: 'rl:' });
  } catch (err) {
    console.warn('Rate limiter: Redis unavailable, using in-memory store');
  }

  const store = redisStore || undefined;

  authRateLimiterImpl = rateLimit({
    ...baseConfig,
    store,
    windowMs: WINDOW_15M,
    max: 60,
    handler: rateLimitHandler(WINDOW_15M),
    message: { success: false, message: 'Too many authentication attempts. Please try again in 15 minutes.' },
  });

  apiRateLimiter = rateLimit({
    ...baseConfig,
    store,
    windowMs: WINDOW_15M,
    max: 1200,
    handler: rateLimitHandler(WINDOW_15M),
    message: { success: false, message: 'Too many API requests. Please try again in 15 minutes.' },
  });

  strictRateLimiterImpl = rateLimit({
    ...baseConfig,
    store,
    windowMs: WINDOW_1H,
    max: 60,
    handler: rateLimitHandler(WINDOW_1H),
    message: { success: false, message: 'Too many attempts. Please try again in an hour.' },
  });

  return { authRateLimiter: authRateLimiterImpl, apiRateLimiter, strictRateLimiter: strictRateLimiterImpl };
};
export const getRateLimiters = () => {
  if (!authRateLimiter || !apiRateLimiter || !strictRateLimiter) {
    throw new Error('Rate limiters not initialized. Call initializeRateLimiters() first.');
  }
  return { authRateLimiter, apiRateLimiter, strictRateLimiter };
};
