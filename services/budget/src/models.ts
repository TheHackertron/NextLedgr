import mongoose, { Schema, Document } from 'mongoose';
import type { IBudget } from '@nextledgr/shared-types';

const categoryBudgetSchema = new Schema(
    {
        category: { type: String, required: true },
        limit: { type: Number, required: true }, // cents
        spent: { type: Number, default: 0 },
        rollover: { type: Boolean, default: false },
    },
    { _id: false }
);

const budgetSchema = new Schema<IBudget & Document>(
    {
        userId: { type: String, required: true, index: true },
        month: { type: Number, required: true, min: 1, max: 12 },
        year: { type: Number, required: true },
        categories: [categoryBudgetSchema],
        alertsEnabled: { type: Boolean, default: true },
        alertThresholds: { type: [Number], default: [50, 80, 100] },
    },
    { timestamps: true }
);

budgetSchema.index({ userId: 1, year: 1, month: 1 }, { unique: true });

export const Budget = mongoose.model<IBudget & Document>('Budget', budgetSchema);
