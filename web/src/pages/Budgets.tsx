import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { PiggyBank, Plus, AlertCircle, Check } from 'lucide-react';
import { useAppSelector } from '../store';
import api from '../api';

function formatAmount(cents: number, currency = 'USD') {
    const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', INR: '₹' };
    return `${symbols[currency] || currency + ' '}${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
}

export default function Budgets() {
    const { user } = useAppSelector((s) => s.auth);
    const currency = user?.currency || 'USD';
    const queryClient = useQueryClient();
    const [showForm, setShowForm] = useState(false);

    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    const { data, isLoading } = useQuery({
        queryKey: ['budget', currentYear, currentMonth],
        queryFn: async () => {
            const { data } = await api.get(`/budgets/${currentYear}/${currentMonth}`);
            return data.data;
        },
    });

    const [budgetCategories, setBudgetCategories] = useState<Array<{ category: string; limit: string; rollover: boolean }>>([]);

    const createMutation = useMutation({
        mutationFn: async (payload: any) => {
            const { data } = await api.post('/budgets', payload);
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['budget'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            setShowForm(false);
        },
    });

    const handleAddCategory = () => {
        setBudgetCategories((prev) => [...prev, { category: '', limit: '', rollover: false }]);
    };

    const handleSubmit = () => {
        createMutation.mutate({
            month: currentMonth,
            year: currentYear,
            categories: budgetCategories.map((c) => ({
                category: c.category,
                limit: Math.round(parseFloat(c.limit) * 100),
                rollover: c.rollover,
            })),
            alertsEnabled: true,
            alertThresholds: [50, 80, 100],
        });
    };

    const initForm = () => {
        const cats = (user?.expenseCategories || []).map((c) => ({ category: c, limit: '', rollover: false }));
        setBudgetCategories(cats);
        setShowForm(true);
    };

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
                <div>
                    <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700 }}>Budgets</h1>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
                        {new Date(currentYear, currentMonth - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </p>
                </div>
                <button className="btn btn-primary" onClick={initForm}>
                    <Plus size={16} /> {data ? 'Edit Budget' : 'Set Budget'}
                </button>
            </div>

            {isLoading ? (
                <div className="grid grid-2">
                    {[...Array(4)].map((_, i) => <div key={i} className="card skeleton" style={{ height: 120 }} />)}
                </div>
            ) : !data && !showForm ? (
                <div className="card">
                    <div className="empty-state">
                        <PiggyBank size={48} className="empty-state-icon" />
                        <p className="empty-state-title">No budget set for this month</p>
                        <p className="empty-state-text">Create a budget to track your spending and get alerts</p>
                        <button className="btn btn-primary" onClick={initForm} style={{ marginTop: 'var(--space-4)' }}>
                            Create Budget
                        </button>
                    </div>
                </div>
            ) : data && !showForm ? (
                <div className="grid grid-2">
                    {data.categories.map((cat: any, i: number) => {
                        const pct = cat.limit > 0 ? Math.round((cat.spent / cat.limit) * 100) : 0;
                        const status = pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : '';
                        return (
                            <motion.div
                                key={cat.category}
                                className="card"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.05 }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
                                    <span style={{ fontWeight: 600 }}>{cat.category}</span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                                        {pct >= 100 && <AlertCircle size={14} style={{ color: 'var(--color-danger)' }} />}
                                        {pct > 0 && pct < 100 && <Check size={14} style={{ color: 'var(--color-success)' }} />}
                                        <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, color: pct >= 100 ? 'var(--color-danger)' : 'var(--color-text-primary)' }}>
                                            {pct}%
                                        </span>
                                    </div>
                                </div>
                                <div className="progress-bar" style={{ marginBottom: 'var(--space-3)' }}>
                                    <div className={`progress-fill ${status}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                                    <span>Spent: {formatAmount(cat.spent, currency)}</span>
                                    <span>Limit: {formatAmount(cat.limit, currency)}</span>
                                </div>
                                {cat.rollover && (
                                    <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-info)', marginTop: 'var(--space-1)', display: 'block' }}>↩ Rollover enabled</span>
                                )}
                            </motion.div>
                        );
                    })}
                </div>
            ) : null}

            {/* Budget Form */}
            {showForm && (
                <div className="card">
                    <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, marginBottom: 'var(--space-6)' }}>Set Category Budgets</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                        {budgetCategories.map((cat, i) => (
                            <div key={i} style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                                <select
                                    className="form-select"
                                    value={cat.category}
                                    onChange={(e) => {
                                        const updated = [...budgetCategories];
                                        updated[i].category = e.target.value;
                                        setBudgetCategories(updated);
                                    }}
                                    style={{ flex: 1 }}
                                >
                                    <option value="">Select category</option>
                                    {(user?.expenseCategories || []).map((c) => (
                                        <option key={c} value={c}>{c}</option>
                                    ))}
                                </select>
                                <input
                                    className="form-input"
                                    type="number"
                                    step="0.01"
                                    placeholder="Limit"
                                    value={cat.limit}
                                    onChange={(e) => {
                                        const updated = [...budgetCategories];
                                        updated[i].limit = e.target.value;
                                        setBudgetCategories(updated);
                                    }}
                                    style={{ width: 130 }}
                                />
                                <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--font-size-xs)', cursor: 'pointer', color: 'var(--color-text-secondary)' }}>
                                    <input
                                        type="checkbox"
                                        checked={cat.rollover}
                                        onChange={(e) => {
                                            const updated = [...budgetCategories];
                                            updated[i].rollover = e.target.checked;
                                            setBudgetCategories(updated);
                                        }}
                                    />
                                    Rollover
                                </label>
                            </div>
                        ))}
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-6)', justifyContent: 'space-between' }}>
                        <button className="btn btn-ghost btn-sm" onClick={handleAddCategory}><Plus size={14} /> Add Category</button>
                        <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                            <button className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
                            <button className="btn btn-primary" onClick={handleSubmit} disabled={createMutation.isPending}>
                                {createMutation.isPending ? 'Saving...' : 'Save Budget'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
