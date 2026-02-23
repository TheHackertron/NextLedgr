import client from 'prom-client';
import { Request, Response, NextFunction } from 'express';

// ---- Default Metrics (GC, event loop, memory) ----
const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'nextledgr_' });

// ---- HTTP Request Metrics ----
const httpRequestDuration = new client.Histogram({
    name: 'nextledgr_http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code', 'service'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [register],
});

const httpRequestTotal = new client.Counter({
    name: 'nextledgr_http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code', 'service'],
    registers: [register],
});

const httpRequestErrors = new client.Counter({
    name: 'nextledgr_http_request_errors_total',
    help: 'Total number of HTTP request errors (4xx and 5xx)',
    labelNames: ['method', 'route', 'status_code', 'service'],
    registers: [register],
});

// ---- DB Connection Gauge ----
const dbConnectionStatus = new client.Gauge({
    name: 'nextledgr_db_connection_status',
    help: 'Database connection status (1 = connected, 0 = disconnected)',
    labelNames: ['service', 'db_type'],
    registers: [register],
});

// ---- Active Connections ----
const activeConnections = new client.Gauge({
    name: 'nextledgr_active_connections',
    help: 'Number of active HTTP connections',
    labelNames: ['service'],
    registers: [register],
});

/**
 * Express middleware that records HTTP request metrics.
 */
export function metricsMiddleware(serviceName: string) {
    return (req: Request, res: Response, next: NextFunction) => {
        const start = process.hrtime.bigint();
        activeConnections.inc({ service: serviceName });

        res.on('finish', () => {
            const durationNs = Number(process.hrtime.bigint() - start);
            const durationSec = durationNs / 1e9;
            const route = normalizeRoute(req.route?.path || req.path);
            const labels = {
                method: req.method,
                route,
                status_code: String(res.statusCode),
                service: serviceName,
            };

            httpRequestDuration.observe(labels, durationSec);
            httpRequestTotal.inc(labels);
            if (res.statusCode >= 400) {
                httpRequestErrors.inc(labels);
            }
            activeConnections.dec({ service: serviceName });
        });

        next();
    };
}

/**
 * Normalize route to avoid high-cardinality labels from path params.
 */
function normalizeRoute(path: string): string {
    return path
        .replace(/\/[0-9a-fA-F]{24}/g, '/:id')  // MongoDB ObjectIds
        .replace(/\/\d+/g, '/:num')                // Numeric params
        .replace(/\?.*/g, '');                       // Strip query strings
}

/**
 * Set DB connection status metric.
 */
export function setDbStatus(serviceName: string, dbType: string, connected: boolean) {
    dbConnectionStatus.set({ service: serviceName, db_type: dbType }, connected ? 1 : 0);
}

/**
 * Express handler for /metrics endpoint (Prometheus scrape target).
 */
export async function metricsHandler(_req: Request, res: Response) {
    try {
        res.setHeader('Content-Type', register.contentType);
        const metrics = await register.metrics();
        res.end(metrics);
    } catch (err) {
        res.status(500).end('Error generating metrics');
    }
}

export { register, httpRequestDuration, httpRequestTotal, httpRequestErrors, dbConnectionStatus };
