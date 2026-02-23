import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Plus, Calendar, TrendingUp, Check, X } from 'lucide-react';
import { useAppSelector } from '../store';
import api from '../api';

function formatAmount(cents: number, currency = 'USD') {
    const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', INR: '₹' };
    return `${symbols[currency] || currency + ' '}${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
}

const priorityColors: Record<string, string> = {
    high: 'var(--color-danger)',
    medium: 'var(--color-warning)',
    low: 'var(--color-info)',
};

export default function Goals() {
    const { user } = useAppSelector((s) => s.auth);
    const currency = user?.currency || 'USD';
    const queryClient = useQueryClient();
    const [showCreate, setShowCreate] = useState(false);
    const [contributeId, setContributeId] = useState<string | null>(null);
    const [contributionAmount, setContributionAmount] = useState('');
    const [contributionNote, setContributionNote] = useState('');

    // Create form
    const [form, setForm] = useState({ name: '', targetAmount: '', deadline: '', priority: 'medium' });

    const { data, isLoading } = useQuery({
        queryKey: ['goals'],
        queryFn: async () => {
            const { data } = await api.get('/goals');
            return data.data;
        },
    });

    const createMutation = useMutation({
        mutationFn: async (payload: any) => {
            const { data } = await api.post('/goals', payload);
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['goals'] });
            setShowCreate(false);
            setForm({ name: '', targetAmount: '', deadline: '', priority: 'medium' });
        },
    });

    const contributeMutation = useMutation({
        mutationFn: async ({ id, amount, note }: { id: string; amount: number; note: string }) => {
            const { data } = await api.post(`/goals/${id}/contribute`, { amount, note });
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['goals'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            setContributeId(null);
            setContributionAmount('');
            setContributionNote('');
        },
    });

    const goals = data || [];

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
                <div>
                    <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700 }}>Savings Goals</h1>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
                        {goals.filter((g: any) => g.status === 'active').length} active goals
                    </p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                    <Plus size={16} /> New Goal
                </button>
            </div>

            {isLoading ? (
                <div className="grid grid-2">
                    {[...Array(4)].map((_, i) => <div key={i} className="card skeleton" style={{ height: 200 }} />)}
                </div>
            ) : goals.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <Target size={48} className="empty-state-icon" />
                        <p className="empty-state-title">No savings goals yet</p>
                        <p className="empty-state-text">Set a goal to start tracking your savings progress</p>
                        <button className="btn btn-primary" onClick={() => setShowCreate(true)} style={{ marginTop: 'var(--space-4)' }}>
                            Create Your First Goal
                        </button>
                    </div>
                </div>
            ) : (
                <div className="grid grid-2">
                    {goals.map((goal: any, i: number) => {
                        const pct = goal.percentage || 0;
                        const circumference = 2 * Math.PI * 45;
                        const strokeDashoffset = circumference - (pct / 100) * circumference;
                        const isCompleted = goal.status === 'completed';

                        return (
                            <motion.div
                                key={goal._id}
                                className="card"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.05 }}
                            >
                                <div style={{ display: 'flex', gap: 'var(--space-5)' }}>
                                    {/* Progress Ring */}
                                    <div style={{ position: 'relative', width: 100, height: 100, flexShrink: 0 }}>
                                        <svg width="100" height="100" viewBox="0 0 100 100">
                                            <circle cx="50" cy="50" r="45" fill="none" stroke="var(--color-bg-input)" strokeWidth="6" />
                                            <circle
                                                cx="50" cy="50" r="45" fill="none"
                                                stroke={isCompleted ? 'var(--color-success)' : 'var(--color-accent)'}
                                                strokeWidth="6"
                                                strokeDasharray={circumference}
                                                strokeDashoffset={strokeDashoffset}
                                                strokeLinecap="round"
                                                transform="rotate(-90 50 50)"
                                                style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                                            />
                                        </svg>
                                        <div style={{
                                            position: 'absolute', inset: 0,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: 'var(--font-size-lg)', fontWeight: 700,
                                            color: isCompleted ? 'var(--color-success)' : 'var(--color-text-primary)',
                                        }}>
                                            {isCompleted ? <Check size={24} /> : `${pct}%`}
                                        </div>
                                    </div>

                                    {/* Info */}
                                    <div style={{ flex: 1 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <div>
                                                <h3 style={{ fontWeight: 600, fontSize: 'var(--font-size-base)' }}>{goal.name}</h3>
                                                <span style={{ fontSize: 'var(--font-size-xs)', color: priorityColors[goal.priority], textTransform: 'capitalize' }}>
                                                    {goal.priority} priority
                                                </span>
                                            </div>
                                            {!isCompleted && (
                                                <button
                                                    className="btn btn-primary btn-sm"
                                                    onClick={() => setContributeId(goal._id)}
                                                >
                                                    <Plus size={12} /> Add
                                                </button>
                                            )}
                                        </div>

                                        <div style={{ marginTop: 'var(--space-3)' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-sm)' }}>
                                                <span>{formatAmount(goal.currentAmount, currency)}</span>
                                                <span style={{ color: 'var(--color-text-muted)' }}>of {formatAmount(goal.targetAmount, currency)}</span>
                                            </div>
                                            <div className="progress-bar" style={{ marginTop: 'var(--space-2)' }}>
                                                <div className={`progress-fill ${pct >= 100 ? '' : ''}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', gap: 'var(--space-4)', marginTop: 'var(--space-3)', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                                                <Calendar size={12} /> {new Date(goal.deadline).toLocaleDateString()}
                                            </span>
                                            {goal.projectedDate && !isCompleted && (
                                                <span style={{
                                                    display: 'flex', alignItems: 'center', gap: 'var(--space-1)',
                                                    color: goal.isOnTrack ? 'var(--color-success)' : 'var(--color-warning)',
                                                }}>
                                                    <TrendingUp size={12} />
                                                    {goal.isOnTrack ? 'On track' : 'Behind schedule'}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Inline Contribution Form */}
                                <AnimatePresence>
                                    {contributeId === goal._id && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                            style={{ marginTop: 'var(--space-4)', borderTop: '1px solid var(--color-border)', paddingTop: 'var(--space-4)' }}
                                        >
                                            <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-end' }}>
                                                <div style={{ flex: 1 }}>
                                                    <label className="form-label">Amount</label>
                                                    <input className="form-input" type="number" step="0.01" placeholder="0.00" value={contributionAmount}
                                                        onChange={(e) => setContributionAmount(e.target.value)} />
                                                </div>
                                                <div style={{ flex: 1 }}>
                                                    <label className="form-label">Note</label>
                                                    <input className="form-input" placeholder="Optional note" value={contributionNote}
                                                        onChange={(e) => setContributionNote(e.target.value)} />
                                                </div>
                                                <button
                                                    className="btn btn-primary btn-sm"
                                                    onClick={() => contributeMutation.mutate({
                                                        id: goal._id,
                                                        amount: Math.round(parseFloat(contributionAmount) * 100),
                                                        note: contributionNote,
                                                    })}
                                                    disabled={!contributionAmount || contributeMutation.isPending}
                                                >
                                                    {contributeMutation.isPending ? '...' : 'Save'}
                                                </button>
                                                <button className="btn btn-ghost btn-sm" onClick={() => setContributeId(null)}>
                                                    <X size={14} />
                                                </button>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </motion.div>
                        );
                    })}
                </div>
            )}

            {/* Create Goal Modal */}
            <AnimatePresence>
                {showCreate && (
                    <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setShowCreate(false)}>
                        <motion.div className="modal" initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
                            onClick={(e) => e.stopPropagation()}>
                            <h2 className="modal-title">New Savings Goal</h2>
                            <form onSubmit={(e) => {
                                e.preventDefault();
                                createMutation.mutate({
                                    name: form.name,
                                    targetAmount: Math.round(parseFloat(form.targetAmount) * 100),
                                    deadline: form.deadline,
                                    priority: form.priority,
                                });
                            }}>
                                <div className="form-group">
                                    <label className="form-label">Goal Name</label>
                                    <input className="form-input" placeholder="e.g. Emergency Fund" value={form.name}
                                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Target Amount</label>
                                    <input className="form-input" type="number" step="0.01" placeholder="10000.00" value={form.targetAmount}
                                        onChange={(e) => setForm((f) => ({ ...f, targetAmount: e.target.value }))} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Deadline</label>
                                    <input className="form-input" type="date" value={form.deadline}
                                        onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Priority</label>
                                    <select className="form-select" value={form.priority}
                                        onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
                                        <option value="low">Low</option>
                                        <option value="medium">Medium</option>
                                        <option value="high">High</option>
                                    </select>
                                </div>
                                <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end' }}>
                                    <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary" disabled={createMutation.isPending}>
                                        {createMutation.isPending ? 'Creating...' : 'Create Goal'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
