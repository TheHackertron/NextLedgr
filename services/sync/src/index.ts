import 'dotenv/config';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import http from 'http';
import { createLogger } from '@nextledgr/shared-utils';

const logger = createLogger('sync-service');
const PORT = process.env.SYNC_SERVICE_PORT || 3007;

const redisConnection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
});

// ---- Queues ----
const syncQueue = new Queue('sync-transactions', { connection: redisConnection });
const recurringQueue = new Queue('generate-recurring', { connection: redisConnection });
const budgetAlertQueue = new Queue('budget-alerts', { connection: redisConnection });

// ---- Workers ----
const syncWorker = new Worker(
    'sync-transactions',
    async (job) => {
        logger.info({ jobId: job.id, userId: job.data.userId }, 'Syncing transactions from bank');
        // Plaid sync logic:
        // 1. Get access token for user
        // 2. Fetch new transactions from Plaid
        // 3. Deduplicate and insert into transaction DB
        // 4. Update account balance cache
        logger.info({ jobId: job.id }, 'Sync completed (stub)');
        return { synced: 0, status: 'stub' };
    },
    { connection: redisConnection, concurrency: 5 }
);

const recurringWorker = new Worker(
    'generate-recurring',
    async (job) => {
        logger.info({ jobId: job.id }, 'Generating recurring transactions');
        // 1. Find all recurring rules where nextExecution <= now
        // 2. Create transaction instances
        // 3. Update nextExecution based on cron pattern
        logger.info({ jobId: job.id }, 'Recurring generation completed (stub)');
        return { generated: 0, status: 'stub' };
    },
    { connection: redisConnection, concurrency: 2 }
);

const budgetAlertWorker = new Worker(
    'budget-alerts',
    async (job) => {
        logger.info({ jobId: job.id }, 'Checking budget thresholds');
        // 1. For each user with budget, calculate spending
        // 2. Check against thresholds
        // 3. Emit notification events for breaches
        logger.info({ jobId: job.id }, 'Budget alerts checked (stub)');
        return { alerts: 0, status: 'stub' };
    },
    { connection: redisConnection, concurrency: 2 }
);

// ---- Schedule recurring jobs ----
async function scheduleJobs() {
    // Run sync every 6 hours
    await syncQueue.add('daily-sync', {}, {
        repeat: { pattern: '0 */6 * * *' },
        removeOnComplete: 100,
        removeOnFail: 50,
    });

    // Generate recurring transactions every hour
    await recurringQueue.add('hourly-recurring', {}, {
        repeat: { pattern: '0 * * * *' },
        removeOnComplete: 100,
    });

    // Check budget alerts every 30 minutes
    await budgetAlertQueue.add('budget-check', {}, {
        repeat: { pattern: '*/30 * * * *' },
        removeOnComplete: 100,
    });

    logger.info('Scheduled jobs registered');
}

// ---- Error handlers ----
syncWorker.on('failed', (job, err) => logger.error({ jobId: job?.id, err }, 'Sync job failed'));
recurringWorker.on('failed', (job, err) => logger.error({ jobId: job?.id, err }, 'Recurring job failed'));
budgetAlertWorker.on('failed', (job, err) => logger.error({ jobId: job?.id, err }, 'Budget alert job failed'));

// ---- Health endpoint (basic HTTP) ----
const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
        success: true,
        data: {
            status: 'ok',
            service: 'sync',
            queues: {
                sync: 'active',
                recurring: 'active',
                budgetAlerts: 'active',
            },
        },
    }));
});

scheduleJobs()
    .then(() => {
        server.listen(PORT, () => logger.info({ port: PORT }, 'Sync service started'));
    })
    .catch((err) => {
        logger.error({ err }, 'Failed to start sync service');
        process.exit(1);
    });
