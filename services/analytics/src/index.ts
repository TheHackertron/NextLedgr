import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import pinoHttp from 'pino-http';
import jwt from 'jsonwebtoken';
import { createLogger, metricsMiddleware, metricsHandler, setDbStatus } from '@nextledgr/shared-utils';
import type { MonthlyTrend, CategorySpend, BudgetUsage, Insight, DashboardData } from '@nextledgr/shared-types';

const logger = createLogger('analytics-service');
const app = express();
const PORT = process.env.ANALYTICS_SERVICE_PORT || 3006;

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN, credentials: true }));
app.use(express.json());
app.use(pinoHttp({ logger }));
app.use(metricsMiddleware('analytics'));

// ---- Connect to transaction DB for aggregation ----
const transactionConn = mongoose.createConnection(
    process.env.MONGODB_URI || 'mongodb://localhost:27017/nextledgr_transactions',
    { dbName: process.env.MONGODB_TRANSACTION_DB || 'nextledgr_transactions' }
);

const budgetConn = mongoose.createConnection(
    process.env.MONGODB_URI || 'mongodb://localhost:27017/nextledgr_budgets',
    { dbName: process.env.MONGODB_BUDGET_DB || 'nextledgr_budgets' }
);

// ---- Auth helper ----
function getUserId(req: express.Request): string | null {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return null;
    try {
        return (jwt.verify(auth.split(' ')[1], process.env.JWT_SECRET || 'dev-secret') as { userId: string }).userId;
    } catch { return null; }
}

// Chart color palette
const COLORS = [
    '#06d6a0', '#118ab2', '#ef476f', '#ffd166', '#073b4c',
    '#8338ec', '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4',
    '#ffeaa7', '#dfe6e9', '#fd79a8', '#6c5ce7', '#00b894',
];

// ---- GET /dashboard — Full dashboard data ----
app.get('/api/analytics/dashboard', async (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    try {
        const txCollection = transactionConn.collection('transactions');
        const now = new Date();
        const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

        // ---- Monthly Trends (last 6 months) ----
        const trendsAgg = await txCollection.aggregate([
            { $match: { userId, date: { $gte: sixMonthsAgo } } },
            {
                $group: {
                    _id: { year: { $year: '$date' }, month: { $month: '$date' }, type: '$type' },
                    total: { $sum: '$amount' },
                },
            },
            { $sort: { '_id.year': 1, '_id.month': 1 } },
        ]).toArray();

        const trendMap = new Map<string, MonthlyTrend>();
        trendsAgg.forEach((t: any) => {
            const key = `${t._id.year}-${String(t._id.month).padStart(2, '0')}`;
            if (!trendMap.has(key)) trendMap.set(key, { month: key, income: 0, expenses: 0, savings: 0 });
            const entry = trendMap.get(key)!;
            if (t._id.type === 'income') entry.income = t.total;
            else if (t._id.type === 'expense') entry.expenses = t.total;
        });
        const trends = Array.from(trendMap.values());
        trends.forEach((t) => (t.savings = t.income - t.expenses));

        // ---- Category Spending (current month) ----
        const categoryAgg = await txCollection.aggregate([
            { $match: { userId, type: 'expense', date: { $gte: currentMonthStart } } },
            { $group: { _id: '$category', total: { $sum: '$amount' } } },
            { $sort: { total: -1 } },
        ]).toArray();

        const totalExpenses = categoryAgg.reduce((s: number, c: any) => s + c.total, 0);
        const categorySpending: CategorySpend[] = categoryAgg.map((c: any, i: number) => ({
            category: c._id,
            amount: c.total,
            percentage: totalExpenses > 0 ? Math.round((c.total / totalExpenses) * 100) : 0,
            color: COLORS[i % COLORS.length],
        }));

        // ---- Current Month Income ----
        const incomeAgg = await txCollection.aggregate([
            { $match: { userId, type: 'income', date: { $gte: currentMonthStart } } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
        ]).toArray();
        const monthlyIncome = incomeAgg[0]?.total || 0;
        const monthlyExpenses = totalExpenses;
        const savingsRate = monthlyIncome > 0 ? Math.round(((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100) : 0;

        // ---- Budget Usage ----
        const budgetUsage: BudgetUsage[] = [];
        try {
            const budgetCollection = budgetConn.collection('budgets');
            const currentBudget = await budgetCollection.findOne({
                userId,
                month: now.getMonth() + 1,
                year: now.getFullYear(),
            });
            if (currentBudget?.categories) {
                currentBudget.categories.forEach((cat: any) => {
                    const spent = categoryAgg.find((c: any) => c._id === cat.category)?.total || 0;
                    budgetUsage.push({
                        category: cat.category,
                        limit: cat.limit,
                        spent,
                        percentage: cat.limit > 0 ? Math.round((spent / cat.limit) * 100) : 0,
                    });
                });
            }
        } catch (e) {
            logger.warn('Budget data unavailable');
        }

        // ---- Smart Insights ----
        const insights: Insight[] = [];

        // Savings rate insight
        if (savingsRate > 20) {
            insights.push({
                id: 'savings-rate', type: 'positive', title: 'Great savings rate!',
                description: `You're saving ${savingsRate}% of your income this month. Keep it up!`,
                value: savingsRate,
            });
        } else if (savingsRate < 0) {
            insights.push({
                id: 'overspending', type: 'negative', title: 'Spending exceeds income',
                description: `You've spent more than earned this month. Consider reviewing your expenses.`,
                value: savingsRate,
            });
        }

        // Top spending category
        if (categorySpending.length > 0) {
            const top = categorySpending[0];
            insights.push({
                id: 'top-category', type: 'info', title: `Top spending: ${top.category}`,
                description: `${top.category} accounts for ${top.percentage}% of your spending.`,
                value: top.amount,
            });
        }

        // Month-over-month change
        if (trends.length >= 2) {
            const current = trends[trends.length - 1];
            const previous = trends[trends.length - 2];
            if (previous.expenses > 0) {
                const change = Math.round(((current.expenses - previous.expenses) / previous.expenses) * 100);
                if (change > 10) {
                    insights.push({
                        id: 'expense-increase', type: 'warning', title: 'Expenses increased',
                        description: `Spending is up ${change}% compared to last month.`,
                        change,
                    });
                } else if (change < -10) {
                    insights.push({
                        id: 'expense-decrease', type: 'positive', title: 'Expenses decreased',
                        description: `Spending is down ${Math.abs(change)}% compared to last month!`,
                        change,
                    });
                }
            }
        }

        // Budget overspend warnings
        budgetUsage.forEach((b) => {
            if (b.percentage >= 100) {
                insights.push({
                    id: `budget-over-${b.category}`, type: 'negative', title: `${b.category} over budget`,
                    description: `You've spent ${b.percentage}% of your ${b.category} budget.`,
                    value: b.spent,
                });
            }
        });

        const dashboard: DashboardData = {
            totalBalance: 0, // Would come from account service
            monthlyIncome,
            monthlyExpenses,
            savingsRate,
            trends,
            categorySpending,
            budgetUsage,
            insights,
        };

        res.json({ success: true, data: dashboard });
    } catch (err: any) {
        logger.error({ err }, 'Dashboard aggregation failed');
        res.status(500).json({ success: false, error: 'Analytics failed' });
    }
});

// Health
app.get('/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok', service: 'analytics' } });
});

app.get('/ready', (_req, res) => {
    const txConnected = transactionConn.readyState === 1;
    const budgetConnected = budgetConn.readyState === 1;
    const allOk = txConnected && budgetConnected;
    setDbStatus('analytics', 'mongodb-transactions', txConnected);
    setDbStatus('analytics', 'mongodb-budgets', budgetConnected);
    res.status(allOk ? 200 : 503).json({
        success: allOk,
        data: {
            status: allOk ? 'ready' : 'not_ready', service: 'analytics',
            checks: { transactionDb: txConnected ? 'connected' : 'disconnected', budgetDb: budgetConnected ? 'connected' : 'disconnected' },
        },
    });
});

app.get('/metrics', metricsHandler);

app.listen(PORT, () => logger.info({ port: PORT }, 'Analytics service started'));

export default app;
