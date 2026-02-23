import { Router, Request, Response } from 'express';
import { Transaction } from './models';
import { transactionSchema, transactionFilterSchema, createAuditEntry } from '@nextledgr/shared-utils';
import jwt from 'jsonwebtoken';

const router = Router();

// ---- Auth middleware (inline for microservice) ----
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

// ---- POST / - Create transaction ----
router.post('/', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const parsed = transactionSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        // Idempotency check
        const idempotencyKey = req.headers['idempotency-key'] as string;
        if (idempotencyKey) {
            const existing = await Transaction.findOne({ userId, idempotencyKey });
            if (existing) return res.json({ success: true, data: existing });
        }

        const transaction = await Transaction.create({
            ...parsed.data,
            userId,
            date: new Date(parsed.data.date),
            idempotencyKey: idempotencyKey || undefined,
        });

        res.status(201).json({ success: true, data: transaction });
    } catch (err: any) {
        if (err.code === 11000) {
            return res.status(409).json({ success: false, error: 'Duplicate transaction (idempotency key)' });
        }
        res.status(500).json({ success: false, error: 'Failed to create transaction' });
    }
});

// ---- GET / - List with filtering, sorting, cursor pagination ----
router.get('/', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const parsed = transactionFilterSchema.safeParse(req.query);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        const {
            type, category, startDate, endDate,
            minAmount, maxAmount, tags, search,
            cursor, limit, sortBy, sortOrder
        } = parsed.data;

        // Build query
        const query: Record<string, any> = { userId };

        if (type) query.type = type;
        if (category) query.category = category;
        if (startDate || endDate) {
            query.date = {};
            if (startDate) query.date.$gte = new Date(startDate);
            if (endDate) query.date.$lte = new Date(endDate);
        }
        if (minAmount || maxAmount) {
            query.amount = {};
            if (minAmount) query.amount.$gte = minAmount;
            if (maxAmount) query.amount.$lte = maxAmount;
        }
        if (tags && tags.length > 0) query.tags = { $in: tags };
        if (search) query.$text = { $search: search };

        // Cursor-based pagination
        if (cursor) {
            const cursorDate = new Date(Buffer.from(cursor, 'base64').toString());
            if (sortOrder === 'desc') {
                query.date = { ...query.date, $lt: cursorDate };
            } else {
                query.date = { ...query.date, $gt: cursorDate };
            }
        }

        const sortDir = sortOrder === 'desc' ? -1 : 1;
        const transactions = await Transaction.find(query)
            .sort({ [sortBy]: sortDir })
            .limit(limit + 1) // fetch one extra to check hasMore
            .lean();

        const hasMore = transactions.length > limit;
        if (hasMore) transactions.pop();

        const nextCursor = hasMore && transactions.length > 0
            ? Buffer.from(transactions[transactions.length - 1].date.toISOString()).toString('base64')
            : undefined;

        const total = await Transaction.countDocuments({ userId });

        res.json({
            success: true,
            data: transactions,
            cursor: nextCursor,
            hasMore,
            total,
        });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'Failed to fetch transactions' });
    }
});

// ---- GET /export/csv ----
router.get('/export/csv', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const transactions = await Transaction.find({ userId }).sort({ date: -1 }).lean();

        const header = 'Date,Type,Category,Merchant,Amount,Currency,Description,Tags\n';
        const rows = transactions.map((t) =>
            `${t.date.toISOString().split('T')[0]},${t.type},${t.category},"${t.merchant}",${t.amount / 100},${t.currency},"${t.description}","${t.tags.join('; ')}"`
        ).join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=transactions.csv');
        res.send(header + rows);
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'CSV export failed' });
    }
});

// ---- GET /export/pdf ----
router.get('/export/pdf', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const PDFDocument = (await import('pdfkit')).default;
        const transactions = await Transaction.find({ userId }).sort({ date: -1 }).lean();

        const doc = new PDFDocument({ margin: 50 });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=transactions.pdf');
        doc.pipe(res);

        // Header
        doc.fontSize(20).text('NextLedgr — Transaction Report', { align: 'center' });
        doc.moveDown();
        doc.fontSize(10).text(`Generated: ${new Date().toISOString().split('T')[0]}`, { align: 'center' });
        doc.moveDown(2);

        // Table header
        doc.fontSize(9).font('Helvetica-Bold');
        doc.text('Date', 50, doc.y, { width: 80, continued: false });

        // Transactions
        doc.font('Helvetica').fontSize(8);
        transactions.forEach((t) => {
            if (doc.y > 700) { doc.addPage(); }
            const date = t.date.toISOString().split('T')[0];
            const amount = `${t.type === 'expense' ? '-' : '+'}${(t.amount / 100).toFixed(2)} ${t.currency}`;
            doc.text(`${date}  |  ${t.type}  |  ${t.category}  |  ${t.merchant}  |  ${amount}`, 50);
        });

        doc.end();
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'PDF export failed' });
    }
});

// ---- GET /:id ----
router.get('/:id', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const transaction = await Transaction.findOne({ _id: req.params.id, userId });
    if (!transaction) return res.status(404).json({ success: false, error: 'Transaction not found' });
    res.json({ success: true, data: transaction });
});

// ---- PUT /:id ----
router.put('/:id', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    try {
        const transaction = await Transaction.findOneAndUpdate(
            { _id: req.params.id, userId },
            { $set: req.body },
            { new: true, runValidators: true }
        );
        if (!transaction) return res.status(404).json({ success: false, error: 'Transaction not found' });
        res.json({ success: true, data: transaction });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'Update failed' });
    }
});

// ---- DELETE /:id ----
router.delete('/:id', async (req: Request, res: Response) => {
    const userId = requireAuth(req, res);
    if (!userId) return;

    const transaction = await Transaction.findOneAndDelete({ _id: req.params.id, userId });
    if (!transaction) return res.status(404).json({ success: false, error: 'Transaction not found' });
    res.json({ success: true, message: 'Transaction deleted' });
});

export default router;
