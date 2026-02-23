import mongoose, { Schema, Document } from 'mongoose';
import type { ITransaction } from '@nextledgr/shared-types';

const transactionSchema = new Schema<ITransaction & Document>(
    {
        userId: { type: String, required: true, index: true },
        accountId: { type: String, required: true, index: true },
        type: { type: String, enum: ['income', 'expense', 'transfer'], required: true },
        amount: { type: Number, required: true }, // cents
        currency: { type: String, default: 'USD', maxlength: 3 },
        category: { type: String, required: true, index: true },
        merchant: { type: String, default: '' },
        description: { type: String, default: '' },
        date: { type: Date, required: true, index: true },
        tags: { type: [String], default: [], index: true },
        notes: { type: String, default: '' },
        receiptUrl: String,
        isRecurring: { type: Boolean, default: false },
        recurringId: String,
        idempotencyKey: { type: String, sparse: true },
    },
    { timestamps: true }
);

// Compound indexes for common queries
transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, category: 1, date: -1 });
transactionSchema.index({ userId: 1, type: 1, date: -1 });
transactionSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

// Text index for full-text search
transactionSchema.index({ merchant: 'text', notes: 'text', description: 'text' });

export const Transaction = mongoose.model<ITransaction & Document>('Transaction', transactionSchema);
