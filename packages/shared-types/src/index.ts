// =============================================
// NextLedgr Shared Types
// =============================================

// ---- User ----
export interface IUser {
    _id: string;
    email: string;
    passwordHash: string;
    name: string;
    avatar?: string;
    mfaEnabled: boolean;
    mfaSecret?: string;
    currency: string; // ISO 4217
    monthlyIncome: number; // in smallest unit (cents)
    expenseCategories: string[];
    onboardingCompleted: boolean;
    kycStatus: 'pending' | 'verified' | 'rejected';
    createdAt: Date;
    updatedAt: Date;
}

export interface IRefreshToken {
    _id: string;
    userId: string;
    token: string;
    expiresAt: Date;
    createdAt: Date;
}

// ---- Account ----
export type AccountType = 'checking' | 'savings' | 'credit' | 'investment' | 'cash';

export interface IAccount {
    _id: string;
    userId: string;
    name: string;
    institution: string;
    maskedNumber: string; // last 4 digits only
    type: AccountType;
    balanceCache: number; // cents
    currency: string;
    lastSync: Date | null;
    plaidAccessToken?: string; // encrypted
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

// ---- Transaction ----
export type TransactionType = 'income' | 'expense' | 'transfer';

export interface ITransaction {
    _id: string;
    userId: string;
    accountId: string;
    type: TransactionType;
    amount: number; // cents, always positive
    currency: string;
    category: string;
    merchant: string;
    description: string;
    date: Date;
    tags: string[];
    notes: string;
    receiptUrl?: string;
    isRecurring: boolean;
    recurringId?: string;
    idempotencyKey?: string;
    createdAt: Date;
    updatedAt: Date;
}

// ---- Budget ----
export interface ICategoryBudget {
    category: string;
    limit: number; // cents
    spent: number; // real-time calculated
    rollover: boolean;
}

export interface IBudget {
    _id: string;
    userId: string;
    month: number; // 1-12
    year: number;
    categories: ICategoryBudget[];
    alertsEnabled: boolean;
    alertThresholds: number[]; // e.g. [50, 80, 100]
    createdAt: Date;
    updatedAt: Date;
}

// ---- Goal ----
export type GoalStatus = 'active' | 'completed' | 'paused' | 'cancelled';

export interface IGoalContribution {
    amount: number; // cents
    date: Date;
    note: string;
}

export interface IGoal {
    _id: string;
    userId: string;
    name: string;
    targetAmount: number; // cents
    currentAmount: number;
    deadline: Date;
    priority: 'low' | 'medium' | 'high';
    status: GoalStatus;
    contributions: IGoalContribution[];
    createdAt: Date;
    updatedAt: Date;
}

// ---- Recurring ----
export interface IRecurring {
    _id: string;
    userId: string;
    accountId: string;
    type: TransactionType;
    amount: number;
    currency: string;
    category: string;
    merchant: string;
    description: string;
    pattern: string; // cron expression
    nextExecution: Date;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

// ---- Audit Log ----
export type AuditAction =
    | 'user.register'
    | 'user.login'
    | 'user.logout'
    | 'user.mfa_enable'
    | 'user.mfa_disable'
    | 'user.password_change'
    | 'user.delete'
    | 'transaction.create'
    | 'transaction.update'
    | 'transaction.delete'
    | 'budget.create'
    | 'budget.update'
    | 'goal.create'
    | 'goal.update'
    | 'goal.contribute'
    | 'account.link'
    | 'account.unlink';

export interface IAuditLog {
    _id: string;
    userId: string;
    action: AuditAction;
    entityType: string;
    entityId: string;
    changes?: Record<string, unknown>;
    ip: string;
    userAgent: string;
    timestamp: Date;
}

// ---- API ----
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
    cursor?: string;
    hasMore: boolean;
    total?: number;
}

export interface AuthTokens {
    accessToken: string;
    expiresIn: number;
}

// ---- Kafka Events ----
export type EventType =
    | 'transaction.created'
    | 'transaction.updated'
    | 'transaction.deleted'
    | 'budget.threshold_reached'
    | 'goal.milestone_reached'
    | 'account.synced';

export interface AppEvent<T = unknown> {
    type: EventType;
    userId: string;
    payload: T;
    timestamp: Date;
    correlationId: string;
}

// ---- Analytics ----
export interface MonthlyTrend {
    month: string; // YYYY-MM
    income: number;
    expenses: number;
    savings: number;
}

export interface CategorySpend {
    category: string;
    amount: number;
    percentage: number;
    color: string;
}

export interface BudgetUsage {
    category: string;
    limit: number;
    spent: number;
    percentage: number;
}

export interface Insight {
    id: string;
    type: 'warning' | 'info' | 'positive' | 'negative';
    title: string;
    description: string;
    value?: number;
    change?: number; // percentage
}

export interface DashboardData {
    totalBalance: number;
    monthlyIncome: number;
    monthlyExpenses: number;
    savingsRate: number;
    trends: MonthlyTrend[];
    categorySpending: CategorySpend[];
    budgetUsage: BudgetUsage[];
    insights: Insight[];
}
