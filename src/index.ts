import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler } from './lib/errors.js';

// Module routes
import authRoutes from './modules/auth/routes.js';
import profileRoutes from './modules/profile/routes.js';
import eventRoutes from './modules/event/routes.js';
import bookingRoutes from './modules/booking/routes.js';
import paymentRoutes from './modules/payment/routes.js';

const app = express();

// ── Global Middleware ────────────────────────────────────────

app.use(helmet());
app.use(cors({
  origin: env.NODE_ENV === 'development'
    ? [env.FRONTEND_URL, 'http://localhost:8081', 'http://localhost:19006', 'http://localhost:19000']
    : env.FRONTEND_URL,
  credentials: true,
}));

// Parse JSON for all routes EXCEPT Stripe webhook (needs raw body)
app.use((req, res, next) => {
  if (req.originalUrl === '/api/v1/payments/webhook') {
    next();
  } else {
    express.json({ limit: '1mb' })(req, res, next);
  }
});

app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ── Health Check ────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '0.1.0',
    uptime: process.uptime(),
  });
});

// ── API Routes (v1) ─────────────────────────────────────────

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/profiles', profileRoutes);
app.use('/api/v1/events', eventRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/payments', paymentRoutes);

// ── 404 Handler ─────────────────────────────────────────────

app.use((_req, res) => {
  res.status(404).json({
    error: { code: 'not_found', message: 'Route not found' },
  });
});

// ── Error Handler (must be last) ────────────────────────────

app.use(errorHandler);

// ── Start Server ────────────────────────────────────────────

app.listen(env.PORT, () => {
  console.log(`
  ┌─────────────────────────────────────────┐
  │  Dating Events API                      │
  │  Environment: ${env.NODE_ENV.padEnd(25)}│
  │  Port: ${String(env.PORT).padEnd(32)}│
  │  Health: http://localhost:${env.PORT}/health    │
  └─────────────────────────────────────────┘
  `);
});

export default app;
