import pino from 'pino';
import { v4 as uuidv4 } from 'uuid';

export const createLogger = (service: string) => {
    return pino({
        name: service,
        level: process.env.LOG_LEVEL || 'info',
        transport:
            process.env.NODE_ENV === 'development'
                ? { target: 'pino-pretty', options: { colorize: true } }
                : undefined,
        formatters: {
            level: (label) => ({ level: label }),
        },
        base: { service, pid: process.pid },
    });
};

export const generateCorrelationId = (): string => uuidv4();
