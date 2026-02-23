import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Building2, Plus, RefreshCw, CreditCard, Wallet, TrendingUp,
    PiggyBank, DollarSign, MoreVertical, Trash2, Edit2, CheckCircle2,
    AlertCircle, Clock,
} from 'lucide-react';
import api from '../api';

interface Account {
    _id: string;
    name: string;
    institution: string;
    maskedNumber: string;
    type: 'checking' | 'savings' | 'credit' | 'investment' | 'cash';
    balanceCache: number;
    currency: string;
    lastSync: string | null;
    isActive: boolean;
    createdAt: string;
}

const ACCOUNT_TYPES = [
    { value: 'checking', label: 'Checking', icon: Wallet },
    { value: 'savings', label: 'Savings', icon: PiggyBank },
    { value: 'credit', label: 'Credit Card', icon: CreditCard },
    { value: 'investment', label: 'Investment', icon: TrendingUp },
    { value: 'cash', label: 'Cash', icon: DollarSign },
] as const;

function getTypeIcon(type: string) {
    return ACCOUNT_TYPES.find((t) => t.value === type)?.icon || Wallet;
}

function getTypeGradient(type: string) {
    const map: Record<string, string> = {
        checking: 'linear-gradient(135deg, hsl(210, 85%, 55%), hsl(230, 75%, 50%))',
        savings: 'linear-gradient(135deg, hsl(160, 70%, 45%), hsl(140, 65%, 40%))',
        credit: 'linear-gradient(135deg, hsl(340, 80%, 55%), hsl(320, 70%, 45%))',
        investment: 'linear-gradient(135deg, hsl(45, 85%, 55%), hsl(30, 80%, 50%))',
        cash: 'linear-gradient(135deg, hsl(270, 70%, 55%), hsl(290, 65%, 50%))',
    };
    return map[type] || map.checking;
}

function timeSince(dateStr: string | null): string {
    if (!dateStr) return 'Never synced';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
}

export default function Accounts() {
    const qc = useQueryClient();
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [menuOpen, setMenuOpen] = useState<string | null>(null);

    const [form, setForm] = useState({
        name: '', institution: '', maskedNumber: '', type: 'checking' as string, currency: 'USD',
    });

    const { data, isLoading } = useQuery({
        queryKey: ['accounts'],
        queryFn: () => api.get('/accounts').then((r) => r.data),
    });

    const accounts: Account[] = data?.data || [];
    const totalBalance = data?.totalBalance || 0;

    const createMutation = useMutation({
        mutationFn: (payload: typeof form) => api.post('/accounts', payload),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['accounts'] }); closeModal(); },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: Partial<typeof form> }) =>
            api.put(`/accounts/${id}`, payload),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['accounts'] }); closeModal(); },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => api.delete(`/accounts/${id}`),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['accounts'] }),
    });

    function closeModal() {
        setShowModal(false);
        setEditingId(null);
        setForm({ name: '', institution: '', maskedNumber: '', type: 'checking', currency: 'USD' });
    }

    function openEdit(account: Account) {
        setForm({
            name: account.name,
            institution: account.institution,
            maskedNumber: account.maskedNumber,
            type: account.type,
            currency: account.currency,
        });
        setEditingId(account._id);
        setShowModal(true);
        setMenuOpen(null);
    }

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (editingId) {
            updateMutation.mutate({ id: editingId, payload: form });
        } else {
            createMutation.mutate(form);
        }
    }

    // Group accounts by type
    const grouped = ACCOUNT_TYPES.map((t) => ({
        ...t,
        accounts: accounts.filter((a) => a.type === t.value),
    })).filter((g) => g.accounts.length > 0);

    return (
        <div>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
                <div>
                    <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700, marginBottom: 'var(--space-1)' }}>Accounts</h1>
                    <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-sm)' }}>
                        Manage your linked financial accounts
                    </p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                    <Plus size={16} /> Add Account
                </button>
            </div>

            {/* Total balance card */}
            <div className="card glass" style={{ marginBottom: 'var(--space-6)', padding: 'var(--space-6)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
                    <div style={{
                        width: 48, height: 48, borderRadius: 'var(--radius-lg)',
                        background: 'linear-gradient(135deg, var(--color-accent), hsl(210, 85%, 60%))',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                        <Building2 size={24} color="white" />
                    </div>
                    <div>
                        <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 2 }}>Total Balance</div>
                        <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700 }}>
                            ${(totalBalance / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </div>
                    </div>
                    <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
                        <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
                            {accounts.length} account{accounts.length !== 1 ? 's' : ''}
                        </div>
                    </div>
                </div>
            </div>

            {/* Plaid Banner */}
            <div className="card" style={{
                marginBottom: 'var(--space-6)', padding: 'var(--space-5)',
                background: 'linear-gradient(135deg, hsla(210, 85%, 55%, 0.1), hsla(270, 70%, 55%, 0.1))',
                border: '1px solid hsla(210, 85%, 55%, 0.2)',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
                    <RefreshCw size={20} style={{ color: 'var(--color-accent)' }} />
                    <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, marginBottom: 2 }}>Bank Sync Integration</div>
                        <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
                            Plaid integration is in sandbox mode. Connect your bank to automatically sync transactions.
                        </div>
                    </div>
                    <button className="btn btn-primary btn-sm" disabled>
                        Connect Bank (Coming Soon)
                    </button>
                </div>
            </div>

            {/* Account groups */}
            {isLoading ? (
                <div className="empty-state">
                    <div className="skeleton" style={{ width: 300, height: 100 }} />
                    <div className="skeleton" style={{ width: 300, height: 100, marginTop: 12 }} />
                </div>
            ) : accounts.length === 0 ? (
                <div className="empty-state" style={{ padding: 'var(--space-12)' }}>
                    <Wallet size={48} strokeWidth={1} style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }} />
                    <h3>No accounts yet</h3>
                    <p style={{ color: 'var(--color-text-muted)', margin: 'var(--space-2) 0 var(--space-4)' }}>
                        Add your first financial account to start tracking balances
                    </p>
                    <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                        <Plus size={16} /> Add Account
                    </button>
                </div>
            ) : (
                grouped.map((group) => (
                    <div key={group.value} style={{ marginBottom: 'var(--space-6)' }}>
                        <h3 style={{
                            fontSize: 'var(--font-size-sm)', fontWeight: 600,
                            color: 'var(--color-text-muted)', textTransform: 'uppercase',
                            letterSpacing: '0.05em', marginBottom: 'var(--space-3)',
                        }}>
                            {group.label} ({group.accounts.length})
                        </h3>
                        <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
                            {group.accounts.map((account) => {
                                const Icon = getTypeIcon(account.type);
                                return (
                                    <div key={account._id} className="card glass" style={{
                                        padding: 'var(--space-4) var(--space-5)',
                                        display: 'flex', alignItems: 'center', gap: 'var(--space-4)',
                                        transition: 'all 200ms ease',
                                        cursor: 'default',
                                    }}>
                                        <div style={{
                                            width: 40, height: 40, borderRadius: 'var(--radius-md)',
                                            background: getTypeGradient(account.type),
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                        }}>
                                            <Icon size={20} color="white" />
                                        </div>

                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontWeight: 600, marginBottom: 2 }}>{account.name}</div>
                                            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                                                {account.institution} {account.maskedNumber ? `• ${account.maskedNumber}` : ''}
                                            </div>
                                        </div>

                                        <div style={{ textAlign: 'right', marginRight: 'var(--space-3)' }}>
                                            <div style={{ fontWeight: 700, fontSize: 'var(--font-size-lg)' }}>
                                                ${(account.balanceCache / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                            </div>
                                            <div style={{
                                                fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)',
                                                display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end',
                                            }}>
                                                {account.lastSync ? (
                                                    <><CheckCircle2 size={10} style={{ color: 'var(--color-success)' }} /> {timeSince(account.lastSync)}</>
                                                ) : (
                                                    <><Clock size={10} /> {timeSince(account.lastSync)}</>
                                                )}
                                            </div>
                                        </div>

                                        {/* Actions menu */}
                                        <div style={{ position: 'relative' }}>
                                            <button
                                                className="btn btn-ghost btn-sm"
                                                onClick={() => setMenuOpen(menuOpen === account._id ? null : account._id)}
                                                style={{ padding: 4 }}
                                            >
                                                <MoreVertical size={16} />
                                            </button>
                                            {menuOpen === account._id && (
                                                <div style={{
                                                    position: 'absolute', right: 0, top: '100%',
                                                    background: 'var(--color-bg-card)', border: '1px solid var(--color-border)',
                                                    borderRadius: 'var(--radius-md)', padding: 'var(--space-1)',
                                                    boxShadow: 'var(--shadow-lg)', zIndex: 50, minWidth: 140,
                                                }}>
                                                    <button
                                                        className="btn btn-ghost btn-sm"
                                                        style={{ width: '100%', justifyContent: 'flex-start' }}
                                                        onClick={() => openEdit(account)}
                                                    >
                                                        <Edit2 size={14} /> Edit
                                                    </button>
                                                    <button
                                                        className="btn btn-ghost btn-sm"
                                                        style={{ width: '100%', justifyContent: 'flex-start', color: 'var(--color-danger)' }}
                                                        onClick={() => { deleteMutation.mutate(account._id); setMenuOpen(null); }}
                                                    >
                                                        <Trash2 size={14} /> Deactivate
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))
            )}

            {/* Add/Edit Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
                    <div className="modal" style={{ maxWidth: 480 }}>
                        <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, marginBottom: 'var(--space-6)' }}>
                            {editingId ? 'Edit Account' : 'Add Account'}
                        </h2>
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label className="label">Account Name</label>
                                <input
                                    className="input" placeholder="e.g. Main Checking"
                                    value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label className="label">Institution</label>
                                <input
                                    className="input" placeholder="e.g. Chase Bank"
                                    value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label className="label">Account Number (last 4 digits)</label>
                                <input
                                    className="input" placeholder="e.g. 1234" maxLength={4}
                                    value={form.maskedNumber} onChange={(e) => setForm({ ...form, maskedNumber: e.target.value })}
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                                <div className="form-group">
                                    <label className="label">Type</label>
                                    <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                                        {ACCOUNT_TYPES.map((t) => (
                                            <option key={t.value} value={t.value}>{t.label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label className="label">Currency</label>
                                    <select className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                                        <option value="USD">USD</option>
                                        <option value="EUR">EUR</option>
                                        <option value="GBP">GBP</option>
                                        <option value="INR">INR</option>
                                        <option value="JPY">JPY</option>
                                        <option value="CAD">CAD</option>
                                    </select>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end', marginTop: 'var(--space-6)' }}>
                                <button type="button" className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={createMutation.isPending || updateMutation.isPending}>
                                    {editingId ? 'Save Changes' : 'Add Account'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
