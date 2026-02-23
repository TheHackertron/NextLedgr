import mongoose, { Schema, Document } from 'mongoose';
import type { IAccount } from '@nextledgr/shared-types';

const accountSchema = new Schema<IAccount & Document>(
    {
        userId: { type: String, required: true, index: true },
        name: { type: String, required: true },
        institution: { type: String, required: true },
        maskedNumber: { type: String, default: '' },
        type: { type: String, enum: ['checking', 'savings', 'credit', 'investment', 'cash'], required: true },
        balanceCache: { type: Number, default: 0 },
        currency: { type: String, default: 'USD', maxlength: 3 },
        lastSync: { type: Date, default: null },
        plaidAccessToken: String, // encrypted
        isActive: { type: Boolean, default: true },
    },
    {
        timestamps: true,
        toJSON: {
            transform: (_doc, ret: any) => {
                delete ret.plaidAccessToken;
                delete ret.__v;
                return ret;
            },
        },
    }
);

accountSchema.index({ userId: 1, isActive: 1 });

export const Account = mongoose.model<IAccount & Document>('Account', accountSchema);
