import 'dotenv/config';
import http from 'http';
import Handlebars from 'handlebars';
import { createLogger } from '@nextledgr/shared-utils';

const logger = createLogger('notification-service');
const PORT = process.env.NOTIFICATION_SERVICE_PORT || 3008;

// ---- Email Templates ----
const templates = {
    budgetAlert: Handlebars.compile(`
    <h2>Budget Alert — {{category}}</h2>
    <p>Hi {{userName}},</p>
    <p>You've reached <strong>{{percentage}}%</strong> of your {{category}} budget for {{month}}/{{year}}.</p>
    <p>Budget: {{limit}} | Spent: {{spent}}</p>
    <p>— NextLedgr Team</p>
  `),
    largeTransaction: Handlebars.compile(`
    <h2>Large Transaction Detected</h2>
    <p>Hi {{userName}},</p>
    <p>A {{type}} of <strong>{{amount}}</strong> was recorded at {{merchant}} on {{date}}.</p>
    <p>If this wasn't you, please review your account immediately.</p>
    <p>— NextLedgr Team</p>
  `),
    goalMilestone: Handlebars.compile(`
    <h2>Goal Milestone! 🎉</h2>
    <p>Hi {{userName}},</p>
    <p>You've reached <strong>{{percentage}}%</strong> of your "{{goalName}}" savings goal!</p>
    <p>Current: {{current}} / Target: {{target}}</p>
    <p>Keep going! — NextLedgr Team</p>
  `),
};

// ---- Notification Senders (stubs) ----
async function sendEmail(to: string, subject: string, html: string): Promise<void> {
    // SendGrid integration stub
    // In production: use @sendgrid/mail
    logger.info({ to, subject }, 'Email sent (stub)');
}

async function sendSMS(to: string, message: string): Promise<void> {
    // Twilio integration stub
    // In production: use twilio SDK
    logger.info({ to }, 'SMS sent (stub)');
}

// ---- Notification Handler ----
async function handleNotification(event: any): Promise<void> {
    try {
        switch (event.type) {
            case 'budget.threshold_reached':
                const budgetHtml = templates.budgetAlert(event.payload);
                await sendEmail(event.payload.email, `Budget Alert: ${event.payload.category}`, budgetHtml);
                break;

            case 'transaction.large':
                const txHtml = templates.largeTransaction(event.payload);
                await sendEmail(event.payload.email, 'Large Transaction Detected', txHtml);
                break;

            case 'goal.milestone_reached':
                const goalHtml = templates.goalMilestone(event.payload);
                await sendEmail(event.payload.email, `Goal Milestone: ${event.payload.goalName}`, goalHtml);
                break;

            default:
                logger.warn({ type: event.type }, 'Unknown notification type');
        }
    } catch (err) {
        logger.error({ err, event }, 'Notification handling failed');
    }
}

// ---- HTTP API for triggering notifications ----
const server = http.createServer(async (req, res) => {
    if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { status: 'ok', service: 'notification' } }));
        return;
    }

    if (req.url === '/ready') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { status: 'ready', service: 'notification', checks: {} } }));
        return;
    }

    if (req.method === 'POST' && req.url === '/notify') {
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', async () => {
            try {
                const event = JSON.parse(body);
                await handleNotification(event);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, message: 'Notification processed' }));
            } catch (err) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: 'Invalid notification payload' }));
            }
        });
        return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'Not found' }));
});

server.listen(PORT, () => {
    logger.info({ port: PORT }, 'Notification service started');
});
