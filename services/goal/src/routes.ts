import { Router, Request, Response } from 'express';
import { Goal } from './models';
import { goalSchema, goalContributionSchema } from '@nextledgr/shared-utils';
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

// Calculate projected completion date based on current saving rate
function calculateProjectedDate(goal: any): Date | null {
    if (!goal.contributions || goal.contributions.length < 2) return null;

    const sorted = [...goal.contributions].sort(
        (a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    const firstDate = new Date(sorted[0].date).getTime();
    const lastDate = new Date(sorted[sorted.length - 1].date).getTime();
    const daysDiff = (lastDate - firstDate) / (1000 * 60 * 60 * 24);

    if (daysDiff <= 0) return null;

    const remaining = goal.targetAmount - goal.currentAmount;
    if (remaining <= 0) return new Date(); // Already completed

    const dailyRate = goal.currentAmount / daysDiff;
    if (dailyRate <= 0) return null;

    const daysToComplete = remaining / dailyRate;
    const projectedDate = new Date(Date.now() + daysToComplete * 24 * 60 * 60 * 1000);
    return projectedDate;
}

// POST / — Create goal
router.post('/', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const parsed = goalSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        const goal = await Goal.create({
            ...parsed.data,
            userId,
            deadline: new Date(parsed.data.deadline),
        });

        res.status(201).json({ success: true, data: goal });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Failed to create goal' });
    }
});

// GET / — List all goals
router.get('/', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const goals = await Goal.find({ userId }).sort({ priority: -1, deadline: 1 });

    const enriched = goals.map((g) => {
        const obj = g.toJSON();
        const percentage = g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0;
        const projectedDate = calculateProjectedDate(g);
        const isOnTrack = projectedDate ? projectedDate <= g.deadline : null;

        return { ...obj, percentage, projectedDate, isOnTrack };
    });

    res.json({ success: true, data: enriched });
});

// POST /:id/contribute — Add contribution
router.post('/:id/contribute', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const parsed = goalContributionSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        const goal = await Goal.findOne({ _id: req.params.id, userId });
        if (!goal) return res.status(404).json({ success: false, error: 'Goal not found' });
        if (goal.status !== 'active') {
            return res.status(400).json({ success: false, error: 'Goal is not active' });
        }

        goal.contributions.push({ ...parsed.data, date: new Date() });
        goal.currentAmount += parsed.data.amount;

        if (goal.currentAmount >= goal.targetAmount) {
            goal.status = 'completed';
        }

        await goal.save();

        const percentage = Math.round((goal.currentAmount / goal.targetAmount) * 100);
        const projectedDate = calculateProjectedDate(goal);

        res.json({
            success: true,
            data: { ...goal.toJSON(), percentage, projectedDate },
        });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Contribution failed' });
    }
});

// PUT /:id — Update goal
router.put('/:id', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const goal = await Goal.findOneAndUpdate(
        { _id: req.params.id, userId },
        { $set: req.body },
        { new: true }
    );
    if (!goal) return res.status(404).json({ success: false, error: 'Goal not found' });
    res.json({ success: true, data: goal });
});

// DELETE /:id
router.delete('/:id', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const goal = await Goal.findOneAndUpdate(
        { _id: req.params.id, userId },
        { status: 'cancelled' },
        { new: true }
    );
    if (!goal) return res.status(404).json({ success: false, error: 'Goal not found' });
    res.json({ success: true, message: 'Goal cancelled' });
});

export default router;
