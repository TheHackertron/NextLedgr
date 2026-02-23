import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
    AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
    ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, RadialBarChart, RadialBar, Legend,
} from 'recharts';
import {
    Wallet, TrendingUp, TrendingDown, PiggyBank,
    AlertTriangle, Info, ThumbsUp, ThumbsDown,
} from 'lucide-react';
import { useAppSelector } from '../store';
import api from '../api';

const COLORS = ['#06d6a0', '#118ab2', '#ef476f', '#ffd166', '#073b4c', '#8338ec', '#ff6b6b', '#4ecdc4'];

function formatAmount(cents: number, currency = 'USD') {
    const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', INR: '₹', CAD: 'C$', AUD: 'A$', JPY: '¥' };
    const sym = symbols[currency] || currency + ' ';
    return `${sym}${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
}

const insightIcons = {
    warning: AlertTriangle,
    info: Info,
    positive: ThumbsUp,
    negative: ThumbsDown,
};

const insightColors = {
    warning: 'var(--color-warning)',
    info: 'var(--color-info)',
    positive: 'var(--color-success)',
    negative: 'var(--color-danger)',
};

export default function Dashboard() {
    const { user } = useAppSelector((s) => s.auth);
    const currency = user?.currency || 'USD';

    const { data: dashboard, isLoading } = useQuery({
        queryKey: ['dashboard'],
        queryFn: async () => {
            const { data } = await api.get('/analytics/dashboard');
            return data.data;
        },
    });

    if (isLoading) {
        return (
            <div>
                <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700, marginBottom: 'var(--space-8)' }}>
                    Dashboard
                </h1>
                <div className="grid grid-4" style={{ marginBottom: 'var(--space-6)' }}>
                    {[...Array(4)].map((_, i) => (
                        <div key={i} className="card skeleton" style={{ height: 120 }} />
                    ))}
                </div>
                <div className="grid grid-2">
                    <div className="card skeleton" style={{ height: 300 }} />
                    <div className="card skeleton" style={{ height: 300 }} />
                </div>
            </div>
        );
    }

    const d = dashboard || {
        totalBalance: 0, monthlyIncome: 0, monthlyExpenses: 0, savingsRate: 0,
        trends: [], categorySpending: [], budgetUsage: [], insights: [],
    };

    const statCards = [
        { label: 'Total Balance', value: formatAmount(d.totalBalance, currency), icon: Wallet, color: 'var(--color-accent)' },
        { label: 'Monthly Income', value: formatAmount(d.monthlyIncome, currency), icon: TrendingUp, color: 'var(--color-income)' },
        { label: 'Monthly Expenses', value: formatAmount(d.monthlyExpenses, currency), icon: TrendingDown, color: 'var(--color-expense)' },
        { label: 'Savings Rate', value: `${d.savingsRate}%`, icon: PiggyBank, color: d.savingsRate >= 0 ? 'var(--color-success)' : 'var(--color-danger)' },
    ];

    const chartTrends = d.trends.map((t: any) => ({
        ...t,
        income: t.income / 100,
        expenses: t.expenses / 100,
        savings: t.savings / 100,
    }));

    // Radial bar data for budget usage
    const radialData = d.budgetUsage.slice(0, 5).map((b: any, i: number) => ({
        name: b.category,
        value: Math.min(b.percentage, 100),
        fill: COLORS[i % COLORS.length],
    }));

    return (
        <div>
            <div style={{ marginBottom: 'var(--space-8)' }}>
                <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700 }}>
                    Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {user?.name?.split(' ')[0]}
                </h1>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
                    Here's your financial summary
                </p>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-4" style={{ marginBottom: 'var(--space-6)' }}>
                {statCards.map((stat, i) => (
                    <motion.div
                        key={stat.label}
                        className="card stat-card"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                                <p className="stat-label">{stat.label}</p>
                                <p className="stat-value" style={{ color: stat.color }}>{stat.value}</p>
                            </div>
                            <div style={{
                                width: 40, height: 40, borderRadius: 'var(--radius-md)',
                                background: `${stat.color}15`, display: 'flex',
                                alignItems: 'center', justifyContent: 'center',
                            }}>
                                <stat.icon size={20} style={{ color: stat.color }} />
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Charts Row 1 */}
            <div className="grid grid-2" style={{ marginBottom: 'var(--space-6)' }}>
                {/* Cash Flow Area Chart */}
                <motion.div
                    className="card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                >
                    <div className="card-header">
                        <div className="card-title">Cash Flow</div>
                        <span className="card-subtitle">Last 6 months</span>
                    </div>
                    <ResponsiveContainer width="100%" height={250}>
                        <AreaChart data={chartTrends}>
                            <defs>
                                <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#06d6a0" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#06d6a0" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#ef476f" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#ef476f" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsla(220, 30%, 25%, 0.3)" />
                            <XAxis dataKey="month" stroke="var(--color-text-muted)" fontSize={12} />
                            <YAxis stroke="var(--color-text-muted)" fontSize={12} />
                            <Tooltip
                                contentStyle={{
                                    background: 'var(--color-bg-modal)',
                                    border: '1px solid var(--color-border)',
                                    borderRadius: 'var(--radius-md)',
                                    color: 'var(--color-text-primary)',
                                }}
                            />
                            <Area type="monotone" dataKey="income" stroke="#06d6a0" fill="url(#incomeGrad)" strokeWidth={2} />
                            <Area type="monotone" dataKey="expenses" stroke="#ef476f" fill="url(#expenseGrad)" strokeWidth={2} />
                        </AreaChart>
                    </ResponsiveContainer>
                </motion.div>

                {/* Spending by Category Pie */}
                <motion.div
                    className="card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                >
                    <div className="card-header">
                        <div className="card-title">Spending by Category</div>
                        <span className="card-subtitle">This month</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <ResponsiveContainer width="50%" height={250}>
                            <PieChart>
                                <Pie
                                    data={d.categorySpending}
                                    dataKey="amount"
                                    nameKey="category"
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={90}
                                    innerRadius={55}
                                    strokeWidth={0}
                                >
                                    {d.categorySpending.map((_: any, i: number) => (
                                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    formatter={(value: number) => formatAmount(value as number, currency)}
                                    contentStyle={{
                                        background: 'var(--color-bg-modal)',
                                        border: '1px solid var(--color-border)',
                                        borderRadius: 'var(--radius-md)',
                                        color: 'var(--color-text-primary)',
                                    }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                        <div style={{ flex: 1 }}>
                            {d.categorySpending.slice(0, 5).map((cat: any, i: number) => (
                                <div key={cat.category} style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: 'var(--space-2) 0',
                                    borderBottom: i < 4 ? '1px solid var(--color-border-light)' : 'none',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                                        <div style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS[i] }} />
                                        <span style={{ fontSize: 'var(--font-size-xs)' }}>{cat.category}</span>
                                    </div>
                                    <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>{cat.percentage}%</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </motion.div>
            </div>

            {/* Charts Row 2 */}
            <div className="grid grid-2" style={{ marginBottom: 'var(--space-6)' }}>
                {/* Income vs Expenses Bar Chart */}
                <motion.div
                    className="card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6 }}
                >
                    <div className="card-header">
                        <div className="card-title">Income vs Expenses</div>
                        <span className="card-subtitle">Monthly comparison</span>
                    </div>
                    <ResponsiveContainer width="100%" height={250}>
                        <BarChart data={chartTrends}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsla(220, 30%, 25%, 0.3)" />
                            <XAxis dataKey="month" stroke="var(--color-text-muted)" fontSize={12} />
                            <YAxis stroke="var(--color-text-muted)" fontSize={12} />
                            <Tooltip
                                contentStyle={{
                                    background: 'var(--color-bg-modal)',
                                    border: '1px solid var(--color-border)',
                                    borderRadius: 'var(--radius-md)',
                                    color: 'var(--color-text-primary)',
                                }}
                            />
                            <Bar dataKey="income" fill="#06d6a0" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="expenses" fill="#ef476f" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </motion.div>

                {/* Budget Usage Radial */}
                <motion.div
                    className="card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.7 }}
                >
                    <div className="card-header">
                        <div className="card-title">Budget Usage</div>
                        <span className="card-subtitle">Category progress</span>
                    </div>
                    {radialData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={250}>
                            <RadialBarChart innerRadius="20%" outerRadius="90%" data={radialData} startAngle={180} endAngle={0}>
                                <RadialBar background dataKey="value" />
                                <Legend
                                    iconSize={8}
                                    formatter={(value) => <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{value}</span>}
                                />
                                <Tooltip
                                    formatter={(value: number) => `${value}%`}
                                    contentStyle={{
                                        background: 'var(--color-bg-modal)',
                                        border: '1px solid var(--color-border)',
                                        borderRadius: 'var(--radius-md)',
                                        color: 'var(--color-text-primary)',
                                    }}
                                />
                            </RadialBarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="empty-state" style={{ minHeight: 200 }}>
                            <p className="empty-state-text">No budget set for this month</p>
                        </div>
                    )}
                </motion.div>
            </div>

            {/* Smart Insights */}
            {d.insights.length > 0 && (
                <motion.div
                    className="card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.8 }}
                >
                    <div className="card-header">
                        <div className="card-title">💡 Smart Insights</div>
                    </div>
                    <div className="grid grid-2">
                        {d.insights.map((insight: any) => {
                            const Icon = insightIcons[insight.type as keyof typeof insightIcons] || Info;
                            const color = insightColors[insight.type as keyof typeof insightColors] || 'var(--color-info)';
                            return (
                                <div
                                    key={insight.id}
                                    style={{
                                        display: 'flex',
                                        gap: 'var(--space-3)',
                                        padding: 'var(--space-4)',
                                        background: `${color}08`,
                                        border: `1px solid ${color}25`,
                                        borderRadius: 'var(--radius-md)',
                                    }}
                                >
                                    <Icon size={20} style={{ color, flexShrink: 0, marginTop: 2 }} />
                                    <div>
                                        <p style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>{insight.title}</p>
                                        <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: 'var(--space-1)' }}>
                                            {insight.description}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </motion.div>
            )}
        </div>
    );
}
