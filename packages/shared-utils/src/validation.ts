import { z } from 'zod';

export const registerSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number')
        .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
    name: z.string().min(1, 'Name is required').max(100),
});

export const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
    mfaCode: z.string().length(6).optional(),
});

export const onboardingSchema = z.object({
    monthlyIncome: z.number().int().positive('Income must be positive'),
    currency: z.string().length(3, 'Currency must be ISO 4217 code'),
    expenseCategories: z.array(z.string().min(1)).min(1, 'At least one category required'),
});

export const transactionSchema = z.object({
    accountId: z.string().min(1),
    type: z.enum(['income', 'expense', 'transfer']),
    amount: z.number().int().positive('Amount must be positive (in cents)'),
    currency: z.string().length(3).default('USD'),
    category: z.string().min(1),
    merchant: z.string().default(''),
    description: z.string().default(''),
    date: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    tags: z.array(z.string()).default([]),
    notes: z.string().default(''),
    isRecurring: z.boolean().default(false),
});

export const transactionFilterSchema = z.object({
    type: z.enum(['income', 'expense', 'transfer']).optional(),
    category: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    minAmount: z.number().int().optional(),
    maxAmount: z.number().int().optional(),
    tags: z.array(z.string()).optional(),
    search: z.string().optional(),
    cursor: z.string().optional(),
    limit: z.number().int().min(1).max(100).default(25),
    sortBy: z.enum(['date', 'amount', 'category']).default('date'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const budgetSchema = z.object({
    month: z.number().int().min(1).max(12),
    year: z.number().int().min(2020).max(2100),
    categories: z.array(
        z.object({
            category: z.string().min(1),
            limit: z.number().int().positive(),
            rollover: z.boolean().default(false),
        })
    ).min(1),
    alertsEnabled: z.boolean().default(true),
    alertThresholds: z.array(z.number().min(0).max(200)).default([50, 80, 100]),
});

export const goalSchema = z.object({
    name: z.string().min(1).max(100),
    targetAmount: z.number().int().positive(),
    deadline: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
});

export const goalContributionSchema = z.object({
    amount: z.number().int().positive(),
    note: z.string().default(''),
});

export const accountSchema = z.object({
    name: z.string().min(1).max(100),
    institution: z.string().min(1),
    maskedNumber: z.string().max(4).default(''),
    type: z.enum(['checking', 'savings', 'credit', 'investment', 'cash']),
    balanceCache: z.number().int().default(0),
    currency: z.string().length(3).default('USD'),
});
