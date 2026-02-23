import mongoose, { Schema, Document } from 'mongoose';
import type { IUser, IRefreshToken, IAuditLog } from '@nextledgr/shared-types';

// ---- User Model ----
const userSchema = new Schema<IUser & Document>(
    {
        email: { type: String, required: true, unique: true, lowercase: true, index: true },
        passwordHash: { type: String, required: true },
        name: { type: String, required: true },
        avatar: String,
        mfaEnabled: { type: Boolean, default: false },
        mfaSecret: String,
        currency: { type: String, default: 'USD', maxlength: 3 },
        monthlyIncome: { type: Number, default: 0 },
        expenseCategories: {
            type: [String],
            default: [
                'Housing', 'Transportation', 'Food & Dining', 'Utilities',
                'Healthcare', 'Entertainment', 'Shopping', 'Education',
                'Personal Care', 'Insurance', 'Savings', 'Other',
            ],
        },
        onboardingCompleted: { type: Boolean, default: false },
        kycStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    },
    {
        timestamps: true,
        toJSON: {
            transform: (_doc, ret: any) => {
                delete ret.passwordHash;
                delete ret.mfaSecret;
                delete ret.__v;
                return ret;
            },
        },
    }
);

// ---- Refresh Token Model ----
const refreshTokenSchema = new Schema<IRefreshToken & Document>(
    {
        userId: { type: String, required: true, index: true },
        token: { type: String, required: true, unique: true },
        expiresAt: { type: Date, required: true, index: { expires: 0 } }, // TTL index
    },
    { timestamps: true }
);

// ---- Audit Log Model (immutable) ----
const auditLogSchema = new Schema<IAuditLog & Document>(
    {
        userId: { type: String, required: true, index: true },
        action: { type: String, required: true },
        entityType: { type: String, required: true },
        entityId: { type: String, required: true },
        changes: Schema.Types.Mixed,
        ip: { type: String, required: true },
        userAgent: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now, index: true },
    },
    {
        timestamps: false,
        strict: true,
        // Make audit logs effectively immutable — no updates/deletes via Mongoose
        capped: false,
    }
);

// Remove update and delete methods from audit log
auditLogSchema.pre('updateOne', function () { throw new Error('Audit logs are immutable'); });
auditLogSchema.pre('deleteOne', function () { throw new Error('Audit logs are immutable'); });
auditLogSchema.pre('findOneAndUpdate', function () { throw new Error('Audit logs are immutable'); });
auditLogSchema.pre('findOneAndDelete', function () { throw new Error('Audit logs are immutable'); });

export const User = mongoose.model<IUser & Document>('User', userSchema);
export const RefreshToken = mongoose.model<IRefreshToken & Document>('RefreshToken', refreshTokenSchema);
export const AuditLog = mongoose.model<IAuditLog & Document>('AuditLog', auditLogSchema);
