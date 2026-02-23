import { Router, Request, Response } from 'express';
import { Account } from './models';
import { accountSchema, maskAccountNumber } from '@nextledgr/shared-utils';
import jwt from 'jsonwebtoken';

const router = Router();

function getUserId(req: Request): string | null {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return null;
    try {
        const decoded = jwt.verify(auth.split(' ')[1], process.env.JWT_SECRET || 'dev-secret') as { userId: string };
        return decoded.userId;
    } catch { return null; }
}

function requireAuth(req: Request, res: Response): string | null {
    const userId = getUserId(req);
    if (!userId) { res.status(401).json({ success: false, error: 'Unauthorized' }); return null; }
    return userId;
}

// POST / — Create account
router.post('/', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const parsed = accountSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        const account = await Account.create({
            ...parsed.data,
            userId,
            maskedNumber: maskAccountNumber(parsed.data.maskedNumber || ''),
        });

        res.status(201).json({ success: true, data: account });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Failed to create account' });
    }
});

// GET / — List user accounts
router.get('/', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const accounts = await Account.find({ userId, isActive: true }).sort({ createdAt: -1 });
    const totalBalance = accounts.reduce((sum, a) => sum + a.balanceCache, 0);
    res.json({ success: true, data: accounts, totalBalance });
});

// GET /:id
router.get('/:id', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const account = await Account.findOne({ _id: req.params.id, userId });
    if (!account) return res.status(404).json({ success: false, error: 'Account not found' });
    res.json({ success: true, data: account });
});

// PUT /:id
router.put('/:id', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const account = await Account.findOneAndUpdate(
            { _id: req.params.id, userId },
            { $set: req.body },
            { new: true, runValidators: true }
        );
        if (!account) return res.status(404).json({ success: false, error: 'Account not found' });
        res.json({ success: true, data: account });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Update failed' });
    }
});

// DELETE /:id — Soft delete
router.delete('/:id', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const account = await Account.findOneAndUpdate(
        { _id: req.params.id, userId },
        { isActive: false },
        { new: true }
    );
    if (!account) return res.status(404).json({ success: false, error: 'Account not found' });
    res.json({ success: true, message: 'Account deactivated' });
});

export default router;
