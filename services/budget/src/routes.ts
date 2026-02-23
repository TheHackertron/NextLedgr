import { Router, Request, Response } from 'express';
import { Budget } from './models';
import { budgetSchema } from '@nextledgr/shared-utils';
import jwt from 'jsonwebtoken';

const router = Router();

function getUserId(req: Request): string | null {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return null;
    try {
        return (jwt.verify(auth.split(' ')[1], process.env.JWT_SECRET || 'dev-secret') as { userId: string }).userId;
    } catch { return null; }
}

function requireAuth(req: Request, res: Response): string | null {
    const userId = getUserId(req);
    if (!userId) { res.status(401).json({ success: false, error: 'Unauthorized' }); return null; }
    return userId;
}

// POST / — Create or update budget for a month
router.post('/', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const parsed = budgetSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        const { month, year, categories, alertsEnabled, alertThresholds } = parsed.data;

        const budget = await Budget.findOneAndUpdate(
            { userId, month, year },
            { categories, alertsEnabled, alertThresholds },
            { upsert: true, new: true, runValidators: true }
        );

        res.status(201).json({ success: true, data: budget });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Failed to save budget' });
    }
});

// GET /current — Get current month budget
router.get('/current', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const now = new Date();
    const budget = await Budget.findOne({
        userId,
        month: now.getMonth() + 1,
        year: now.getFullYear(),
    });

    if (!budget) {
        return res.json({ success: true, data: null, message: 'No budget set for this month' });
    }

    res.json({ success: true, data: budget });
});

// GET /:year/:month — Get specific month budget
router.get('/:year/:month', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const budget = await Budget.findOne({
        userId,
        year: parseInt(req.params.year),
        month: parseInt(req.params.month),
    });

    if (!budget) return res.status(404).json({ success: false, error: 'Budget not found' });
    res.json({ success: true, data: budget });
});

// PUT /update-spent — Called internally when transactions change
router.put('/update-spent', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const { month, year, category, spent } = req.body;
        const budget = await Budget.findOne({ userId, month, year });
        if (!budget) return res.status(404).json({ success: false, error: 'Budget not found' });

        const catBudget = budget.categories.find((c) => c.category === category);
        if (catBudget) {
            catBudget.spent = spent;
            await budget.save();
        }

        // Check thresholds and return alerts
        const alerts: string[] = [];
        budget.categories.forEach((c) => {
            if (c.limit > 0) {
                const percentage = (c.spent / c.limit) * 100;
                budget.alertThresholds.forEach((threshold) => {
                    if (percentage >= threshold) {
                        alerts.push(`${c.category} has reached ${Math.round(percentage)}% of budget (threshold: ${threshold}%)`);
                    }
                });
            }
        });

        res.json({ success: true, data: budget, alerts });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Failed to update spending' });
    }
});

// GET / — List all budgets for user
router.get('/', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const budgets = await Budget.find({ userId }).sort({ year: -1, month: -1 });
    res.json({ success: true, data: budgets });
});

export default router;
