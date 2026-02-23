import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import mongoSanitize from 'express-mongo-sanitize';
import pinoHttp from 'pino-http';
import { createLogger, metricsMiddleware, metricsHandler, setDbStatus } from '@nextledgr/shared-utils';
import routes from './routes';

const logger = createLogger('account-service');
const app = express();
const PORT = process.env.ACCOUNT_SERVICE_PORT || 3002;

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN, credentials: true }));
app.use(express.json());
app.use(mongoSanitize());
app.use(pinoHttp({ logger }));
app.use(metricsMiddleware('account'));
app.use('/api/accounts', routes);

app.get('/health', async (_req, res) => {
    const dbState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.json({ success: true, data: { status: 'ok', service: 'account', db: dbState } });
});

app.get('/ready', async (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    setDbStatus('account', 'mongodb', dbConnected);
    res.status(dbConnected ? 200 : 503).json({
        success: dbConnected,
        data: { status: dbConnected ? 'ready' : 'not_ready', service: 'account', checks: { mongodb: dbConnected ? 'connected' : 'disconnected' } },
    });
});

app.get('/metrics', metricsHandler);

mongoose
    .connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/nextledgr_accounts', {
        dbName: process.env.MONGODB_ACCOUNT_DB || 'nextledgr_accounts',
    })
    .then(() => {
        logger.info('Connected to MongoDB Atlas');
        app.listen(PORT, () => logger.info({ port: PORT }, 'Account service started'));
    })
    .catch((err) => { logger.error({ err }, 'MongoDB connection failed'); process.exit(1); });

export default app;
