import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, Download, Filter, X, ArrowUpCircle, ArrowDownCircle, ArrowLeftRight, FileText } from 'lucide-react';
import { useAppSelector } from '../store';
import api from '../api';

function formatAmount(cents: number, currency = 'USD') {
    const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', INR: '₹' };
    return `${symbols[currency] || currency + ' '}${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
}

const typeIcons: Record<string, any> = {
    income: ArrowUpCircle,
    expense: ArrowDownCircle,
    transfer: ArrowLeftRight,
};

const typeColors: Record<string, string> = {
    income: 'var(--color-income)',
    expense: 'var(--color-expense)',
    transfer: 'var(--color-transfer)',
};

export default function Transactions() {
    const { user } = useAppSelector((s) => s.auth);
    const currency = user?.currency || 'USD';
    const queryClient = useQueryClient();

    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [type, setType] = useState('');
    const [showModal, setShowModal] = useState(false);

    // Form state
    const [form, setForm] = useState({
        type: 'expense' as string,
        amount: '',
        category: '',
        merchant: '',
        description: '',
        date: new Date().toISOString().split('T')[0],
        tags: '',
        accountId: 'default',
    });

    const { data, isLoading } = useQuery({
        queryKey: ['transactions', search, category, type],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (search) params.set('search', search);
            if (category) params.set('category', category);
            if (type) params.set('type', type);
            params.set('limit', '50');
            const { data } = await api.get(`/transactions?${params}`);
            return data;
        },
    });

    const createMutation = useMutation({
        mutationFn: async (tx: any) => {
            const { data } = await api.post('/transactions', tx, {
                headers: { 'Idempotency-Key': `tx-${Date.now()}-${Math.random().toString(36).slice(2)}` },
            });
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            setShowModal(false);
            setForm({ type: 'expense', amount: '', category: '', merchant: '', description: '', date: new Date().toISOString().split('T')[0], tags: '', accountId: 'default' });
        },
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        createMutation.mutate({
            ...form,
            amount: Math.round(parseFloat(form.amount) * 100),
            tags: form.tags ? form.tags.split(',').map((t) => t.trim()) : [],
        });
    };

    const handleExport = async (format: 'csv' | 'pdf') => {
        const response = await api.get(`/transactions/export/${format}`, { responseType: 'blob' });
        const url = URL.createObjectURL(response.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = `transactions.${format}`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const transactions = data?.data || [];

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
                <div>
                    <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700 }}>Transactions</h1>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
                        {data?.total || 0} total transactions
                    </p>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleExport('csv')}>
                        <Download size={14} /> CSV
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleExport('pdf')}>
                        <FileText size={14} /> PDF
                    </button>
                    <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                        <Plus size={16} /> Add Transaction
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="card" style={{ marginBottom: 'var(--space-6)', padding: 'var(--space-4)' }}>
                <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                        <input
                            id="tx-search"
                            className="form-input"
                            placeholder="Search transactions..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            style={{ paddingLeft: 40 }}
                        />
                    </div>
                    <select id="tx-type-filter" className="form-select" value={type} onChange={(e) => setType(e.target.value)} style={{ width: 150 }}>
                        <option value="">All types</option>
                        <option value="income">Income</option>
                        <option value="expense">Expense</option>
                        <option value="transfer">Transfer</option>
                    </select>
                    <select id="tx-category-filter" className="form-select" value={category} onChange={(e) => setCategory(e.target.value)} style={{ width: 180 }}>
                        <option value="">All categories</option>
                        {(user?.expenseCategories || []).map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                    {(search || category || type) && (
                        <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setCategory(''); setType(''); }}>
                            <X size={14} /> Clear
                        </button>
                    )}
                </div>
            </div>

            {/* Transaction List */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {isLoading ? (
                    <div style={{ padding: 'var(--space-8)' }}>
                        {[...Array(5)].map((_, i) => <div key={i} className="skeleton" style={{ height: 48, marginBottom: 'var(--space-3)' }} />)}
                    </div>
                ) : transactions.length === 0 ? (
                    <div className="empty-state">
                        <ArrowLeftRight size={48} className="empty-state-icon" />
                        <p className="empty-state-title">No transactions yet</p>
                        <p className="empty-state-text">Add your first transaction to start tracking your finances</p>
                    </div>
                ) : (
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Type</th>
                                <th>Category</th>
                                <th>Merchant</th>
                                <th style={{ textAlign: 'right' }}>Amount</th>
                                <th>Tags</th>
                            </tr>
                        </thead>
                        <tbody>
                            {transactions.map((tx: any, i: number) => {
                                const Icon = typeIcons[tx.type] || ArrowLeftRight;
                                return (
                                    <motion.tr
                                        key={tx._id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: i * 0.03 }}
                                    >
                                        <td>{new Date(tx.date).toLocaleDateString()}</td>
                                        <td>
                                            <span className={`badge badge-${tx.type}`}>
                                                <Icon size={12} /> {tx.type}
                                            </span>
                                        </td>
                                        <td>{tx.category}</td>
                                        <td style={{ color: 'var(--color-text-secondary)' }}>{tx.merchant || '—'}</td>
                                        <td style={{ textAlign: 'right', fontWeight: 600, color: typeColors[tx.type] }}>
                                            {tx.type === 'expense' ? '-' : '+'}{formatAmount(tx.amount, currency)}
                                        </td>
                                        <td>
                                            {tx.tags?.map((tag: string) => (
                                                <span key={tag} style={{
                                                    fontSize: 'var(--font-size-xs)', background: 'var(--color-bg-input)',
                                                    padding: '2px 8px', borderRadius: 'var(--radius-full)', marginRight: 4,
                                                }}>{tag}</span>
                                            ))}
                                        </td>
                                    </motion.tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Add Transaction Modal */}
            <AnimatePresence>
                {showModal && (
                    <motion.div
                        className="modal-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setShowModal(false)}
                    >
                        <motion.div
                            className="modal"
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 className="modal-title">Add Transaction</h2>
                            <form onSubmit={handleSubmit}>
                                <div className="form-group">
                                    <label className="form-label">Type</label>
                                    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                                        {['expense', 'income', 'transfer'].map((t) => (
                                            <button
                                                key={t}
                                                type="button"
                                                onClick={() => setForm((f) => ({ ...f, type: t }))}
                                                className={`badge badge-${t}`}
                                                style={{
                                                    padding: 'var(--space-2) var(--space-4)',
                                                    cursor: 'pointer',
                                                    border: form.type === t ? `2px solid ${typeColors[t]}` : '2px solid transparent',
                                                    fontSize: 'var(--font-size-sm)',
                                                }}
                                            >
                                                {t.charAt(0).toUpperCase() + t.slice(1)}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Amount</label>
                                    <input id="tx-amount" className="form-input" type="number" step="0.01" placeholder="0.00"
                                        value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} required />
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Category</label>
                                    <select id="tx-category" className="form-select" value={form.category}
                                        onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} required>
                                        <option value="">Select category</option>
                                        {(user?.expenseCategories || []).map((c) => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Merchant</label>
                                    <input id="tx-merchant" className="form-input" value={form.merchant}
                                        onChange={(e) => setForm((f) => ({ ...f, merchant: e.target.value }))} placeholder="e.g. Amazon" />
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Date</label>
                                    <input id="tx-date" className="form-input" type="date" value={form.date}
                                        onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required />
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Tags (comma separated)</label>
                                    <input id="tx-tags" className="form-input" value={form.tags}
                                        onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} placeholder="groceries, weekly" />
                                </div>

                                <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end', marginTop: 'var(--space-6)' }}>
                                    <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                                    <button id="tx-submit" type="submit" className="btn btn-primary" disabled={createMutation.isPending}>
                                        {createMutation.isPending ? 'Adding...' : 'Add Transaction'}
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
