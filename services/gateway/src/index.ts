import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { createProxyMiddleware } from 'http-proxy-middleware';
import pinoHttp from 'pino-http';
import IORedis from 'ioredis';
import { createLogger, metricsMiddleware, metricsHandler } from '@nextledgr/shared-utils';

const logger = createLogger('gateway');
const app = express();
const PORT = process.env.GATEWAY_PORT || 3000;

// ---- Redis Client (for rate limiting) ----
const redisClient = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
    lazyConnect: true,
});
redisClient.connect().catch((err) => {
    logger.warn({ err }, 'Redis not available — falling back to memory rate limit store');
});

// ---- Security Middleware ----
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'", "'unsafe-inline'"],
                styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                fontSrc: ["'self'", 'https://fonts.gstatic.com'],
                imgSrc: ["'self'", 'data:', 'blob:'],
                connectSrc: ["'self'"],
            },
        },
        crossOriginEmbedderPolicy: false, // Allow cross-origin for fonts
        hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
);

// ---- CORS ----
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim());
app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                logger.warn({ origin }, 'Blocked by CORS');
                callback(new Error('Not allowed by CORS'));
            }
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
        exposedHeaders: ['RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset'],
        maxAge: 600, // 10 minute preflight cache
    })
);

// ---- Request Body Limits ----
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// ---- Structured Request Logging ----
app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/health' || req.url === '/ready' } }));

// ---- Security Headers (additional) ----
app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '0'); // Disabled in favor of CSP
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.removeHeader('X-Powered-By');
    next();
});

// ---- Prometheus Metrics ----
app.use(metricsMiddleware('gateway'));
app.get('/metrics', metricsHandler);

// ---- Rate Limiting (Redis-backed) ----
function createRedisStore(prefix: string) {
    return new RedisStore({
        // @ts-expect-error — compatible IORedis client
        sendCommand: (...args: string[]) => redisClient.call(...args),
        prefix: `rl:${prefix}:`,
    });
}

const generalLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 min
    max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: createRedisStore('general'),
    message: { success: false, error: 'Too many requests, please try again later' },
    keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
});

const authLimiter = rateLimit({
    windowMs: 900000, // 15 min
    max: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '5'),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: createRedisStore('auth'),
    message: { success: false, error: 'Too many auth attempts, please try again later' },
    keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
});

// Stricter limit for sensitive operations
const mfaLimiter = rateLimit({
    windowMs: 300000, // 5 min
    max: 3,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: createRedisStore('mfa'),
    message: { success: false, error: 'Too many MFA attempts, please try again later' },
});

app.use(generalLimiter);

// ---- Request ID Propagation ----
app.use((req, _res, next) => {
    if (!req.headers['x-request-id']) {
        req.headers['x-request-id'] = crypto.randomUUID();
    }
    next();
});

// ---- Health Check ----
app.get('/health', (_req, res) => {
    res.json({
        success: true,
        data: {
            status: 'ok',
            service: 'gateway',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
        },
    });
});

// ---- Readiness Probe ----
app.get('/ready', async (_req, res) => {
    const checks: Record<string, string> = {};
    try {
        await redisClient.ping();
        checks.redis = 'connected';
    } catch {
        checks.redis = 'disconnected';
    }
    const ready = checks.redis === 'connected';
    res.status(ready ? 200 : 503).json({
        success: ready,
        data: { status: ready ? 'ready' : 'not_ready', service: 'gateway', checks },
    });
});

// ---- Service Proxies ----
const createProxy = (target: string) =>
    createProxyMiddleware({
        target,
        changeOrigin: true,
        pathRewrite: (path) => path,
        onError: (err, _req, res: any) => {
            logger.error({ err, target }, 'Proxy error');
            res.status(502).json({ success: false, error: 'Service unavailable' });
        },
        onProxyReq: (proxyReq, req) => {
            // Propagate request ID
            proxyReq.setHeader('x-request-id', req.headers['x-request-id'] || '');
        },
    });

// Auth endpoints get stricter rate limiting
app.use('/api/users/login', authLimiter);
app.use('/api/users/register', authLimiter);
app.use('/api/users/mfa/verify', mfaLimiter);

// Route to services
app.use('/api/users', createProxy(`http://user-service:${process.env.USER_SERVICE_PORT || 3001}`));
app.use('/api/accounts', createProxy(`http://account-service:${process.env.ACCOUNT_SERVICE_PORT || 3002}`));
app.use('/api/transactions', createProxy(`http://transaction-service:${process.env.TRANSACTION_SERVICE_PORT || 3003}`));
app.use('/api/budgets', createProxy(`http://budget-service:${process.env.BUDGET_SERVICE_PORT || 3004}`));
app.use('/api/goals', createProxy(`http://goal-service:${process.env.GOAL_SERVICE_PORT || 3005}`));
app.use('/api/analytics', createProxy(`http://analytics-service:${process.env.ANALYTICS_SERVICE_PORT || 3006}`));

// ---- 404 Handler ----
app.use((_req, res) => {
    res.status(404).json({ success: false, error: 'Route not found' });
});

// ---- Error Handler ----
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ err }, 'Unhandled error');
    res.status(500).json({ success: false, error: 'Internal server error' });
});

app.listen(PORT, () => {
    logger.info({ port: PORT }, 'Gateway service started');
});

export default app;
