import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import mongoSanitize from 'express-mongo-sanitize';
import pinoHttp from 'pino-http';
import { createLogger, metricsMiddleware, metricsHandler, setDbStatus } from '@nextledgr/shared-utils';
import routes from './routes';

const logger = createLogger('transaction-service');
const app = express();
const PORT = process.env.TRANSACTION_SERVICE_PORT || 3003;

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(mongoSanitize());
app.use(pinoHttp({ logger }));
app.use(metricsMiddleware('transaction'));

app.use('/api/transactions', routes);

app.get('/health', async (_req, res) => {
    const dbState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.json({ success: true, data: { status: 'ok', service: 'transaction', db: dbState } });
});

app.get('/ready', async (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    setDbStatus('transaction', 'mongodb', dbConnected);
    res.status(dbConnected ? 200 : 503).json({
        success: dbConnected,
        data: { status: dbConnected ? 'ready' : 'not_ready', service: 'transaction', checks: { mongodb: dbConnected ? 'connected' : 'disconnected' } },
    });
});

app.get('/metrics', metricsHandler);

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/nextledgr_transactions';

mongoose
    .connect(MONGO_URI, { dbName: process.env.MONGODB_TRANSACTION_DB || 'nextledgr_transactions' })
    .then(() => {
        logger.info('Connected to MongoDB Atlas');
        app.listen(PORT, () => logger.info({ port: PORT }, 'Transaction service started'));
    })
    .catch((err) => {
        logger.error({ err }, 'MongoDB connection failed');
        process.exit(1);
    });

export default app;
