import rateLimit from 'express-rate-limit';

const WINDOW_15M = 15 * 60 * 1000;
const WINDOW_1H = 60 * 60 * 1000;

const getRateLimitKey = (req) => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  return clientIp;
};

const baseConfig = {
  keyGenerator: getRateLimitKey,
  standardHeaders: true,
  legacyHeaders: false,
};

const rateLimitHandler = (windowMs) => (req, res) => {
  res.status(429).set('Retry-After', String(Math.ceil(windowMs / 1000))).json({
    success: false,
    message: 'Too many requests. Please try again later.',
  });
};

export const authRateLimiter = rateLimit({
  ...baseConfig,
  windowMs: WINDOW_15M,
  max: 5,
  handler: rateLimitHandler(WINDOW_15M),
  message: { success: false, message: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

export const apiRateLimiter = rateLimit({
  ...baseConfig,
  windowMs: WINDOW_15M,
  max: 600,
  handler: rateLimitHandler(WINDOW_15M),
  message: { success: false, message: 'Too many API requests. Please try again in 15 minutes.' },
});

export const strictRateLimiter = rateLimit({
  ...baseConfig,
  windowMs: WINDOW_1H,
  max: 30,
  handler: rateLimitHandler(WINDOW_1H),
  message: { success: false, message: 'Too many attempts. Please try again in an hour.' },
});

export const initializeRateLimiters = async () => {
  return { authRateLimiter, apiRateLimiter, strictRateLimiter };
};

export const shutdownRateLimiters = async () => {
  // No-op: memory store requires no cleanup
};

export const getRateLimiters = () => {
  return { authRateLimiter, apiRateLimiter, strictRateLimiter };
};
