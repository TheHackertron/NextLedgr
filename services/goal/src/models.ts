import mongoose, { Schema, Document } from 'mongoose';
import type { IGoal } from '@nextledgr/shared-types';

const contributionSchema = new Schema(
    {
        amount: { type: Number, required: true },
        date: { type: Date, default: Date.now },
        note: { type: String, default: '' },
    },
    { _id: true }
);

const goalSchema = new Schema<IGoal & Document>(
    {
        userId: { type: String, required: true, index: true },
        name: { type: String, required: true },
        targetAmount: { type: Number, required: true },
        currentAmount: { type: Number, default: 0 },
        deadline: { type: Date, required: true },
        priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
        status: { type: String, enum: ['active', 'completed', 'paused', 'cancelled'], default: 'active' },
        contributions: [contributionSchema],
    },
    { timestamps: true }
);

goalSchema.index({ userId: 1, status: 1 });

export const Goal = mongoose.model<IGoal & Document>('Goal', goalSchema);
