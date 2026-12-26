import express from 'express';
import compression from 'compression';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables from server/.env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

// Validate critical startup environment variables
import { validateEnvironment } from './src/config/env.js';
validateEnvironment();

// Import structured logger & connection monitor (Aashray Standard)
import logger from './src/config/logger.js';
import httpLogger from './src/middleware/Logger.js';
import connectionMonitor from './src/config/connectionMonitor.js';

// Import modular routes & rate limiting
import healthRoutes from './src/routes/health.routes.js';
import sportsRoutes from './src/routes/sports.routes.js';
import lookupRoutes, { handlePlayerLookup, handleReferrerLookup } from './src/routes/lookup.routes.js';
import uploadRoutes from './src/routes/upload.routes.js';
import registrationRoutes from './src/routes/registration.routes.js';
import razorpayRoutes from './src/routes/razorpay.routes.js';
import adminRoutes from './src/routes/admin.routes.js';
import cricketRoutes from './src/routes/cricket.routes.js';
import authRoutes from './src/routes/auth.routes.js';
import adminUsersRoutes from './src/routes/admin.users.routes.js';
import feedbackRoutes from './src/routes/feedback.routes.js';
import { lookupRateLimiter, paymentRateLimiter, registrationRateLimiter, authRateLimiter } from './src/middleware/rateLimiter.js';
import { notFoundHandler, globalErrorHandler } from './src/middleware/errorHandler.js';
import { securityHeadersMiddleware, corsOptions } from './src/middleware/security.js';

const app = express();
const port = process.env.PORT || 5005;

import pool from './src/config/db.js';

// Security & Parsing Middleware
app.set('etag', 'strong');
app.use(compression());
app.use(securityHeadersMiddleware);
app.use(cors(corsOptions()));
app.use(cookieParser());
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  },
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Correlation ID & Structured HTTP Request Logger (Aashray Standard)
app.use(httpLogger);

// 1. Health & Readiness Probes (Root level & /api level)
app.use('/', healthRoutes);
app.use('/api', healthRoutes);

// Serve existing team logos from admin app (single source of truth)
app.use('/team-logos', express.static(path.join(__dirname, '../admin/public/team-logos'), { maxAge: '7d', immutable: true }));

// 2. Sensitive Route Rate Limiting
app.use(['/api/player-lookup', '/mumukshu-lookup', '/card/lookup'], lookupRateLimiter);
app.use(['/api/referrer-lookup', '/referrer-lookup', '/reference-lookup'], lookupRateLimiter);
app.use('/api/register', registrationRateLimiter);
app.use('/api/razorpay', paymentRateLimiter);
app.use('/api/auth/login', authRateLimiter);

// 3. Core API Routes (Mounted under /api)
app.use('/api', authRoutes);
app.use('/api', adminUsersRoutes);
app.use('/api', sportsRoutes);
app.use('/api', lookupRoutes);
app.use('/api', uploadRoutes);
app.use('/api', registrationRoutes);
app.use('/api', razorpayRoutes);
app.use('/api', adminRoutes);
app.use('/api', cricketRoutes);
app.use('/api', feedbackRoutes);

// 4. Fallback Root-Level Aliases for Lookups (backward compatibility)
app.get('/mumukshu-lookup', handlePlayerLookup);
app.get('/card/lookup', handlePlayerLookup);
app.get('/referrer-lookup', handleReferrerLookup);
app.get('/reference-lookup', handleReferrerLookup);

// 5. Centralized 404 & Error Handlers
app.use(notFoundHandler);
app.use(globalErrorHandler);

// Start Server if not running in test runner
const isTestEnv = process.env.NODE_ENV === 'test' || process.argv.some((arg) => arg.includes('test'));
if (!isTestEnv) {
  const server = app.listen(port, '0.0.0.0', () => {
    logger.info(`Server running on port ${port} (0.0.0.0)`);
    // Start database connection pool monitoring & keep-alive
    connectionMonitor.start();
  });

  const handleShutdown = async (signal) => {
    logger.info(`🛑 [SHUTDOWN] Received ${signal}. Gracefully stopping RPL server...`);
    connectionMonitor.stop();
    server.close(async () => {
      logger.info('🔒 [SHUTDOWN] HTTP listener closed. Draining database connections...');
      try {
        await pool.end();
        logger.info('✅ [SHUTDOWN] Database pool closed successfully.');
      } catch (err) {
        logger.error(`⚠️ [SHUTDOWN] Error closing database pool: ${err.message}`);
      }
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

export default app;
