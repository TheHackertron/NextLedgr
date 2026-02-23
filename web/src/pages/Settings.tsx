import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppSelector, useAppDispatch, setUser } from '../store';
import api from '../api';
import {
    User, Shield, Palette, Tag, Download, Trash2, Eye, EyeOff,
    Check, AlertTriangle, Smartphone, Copy, CheckCircle2, Loader2,
} from 'lucide-react';

type Tab = 'profile' | 'security' | 'preferences' | 'data';

const TABS: { key: Tab; label: string; icon: typeof User }[] = [
    { key: 'profile', label: 'Profile', icon: User },
    { key: 'security', label: 'Security', icon: Shield },
    { key: 'preferences', label: 'Preferences', icon: Palette },
    { key: 'data', label: 'Data & Privacy', icon: Download },
];

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'CHF'];

const DEFAULT_CATEGORIES = [
    'Housing', 'Transportation', 'Food & Dining', 'Utilities',
    'Healthcare', 'Entertainment', 'Shopping', 'Education',
    'Personal Care', 'Insurance', 'Savings', 'Other',
];

export default function Settings() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const qc = useQueryClient();
    const [activeTab, setActiveTab] = useState<Tab>('profile');

    return (
        <div>
            <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700, marginBottom: 'var(--space-6)' }}>Settings</h1>

            {/* Tab bar */}
            <div style={{
                display: 'flex', gap: 'var(--space-1)', marginBottom: 'var(--space-6)',
                borderBottom: '1px solid var(--color-border)', paddingBottom: 'var(--space-1)',
            }}>
                {TABS.map(({ key, label, icon: Icon }) => (
                    <button
                        key={key}
                        onClick={() => setActiveTab(key)}
                        className="btn btn-ghost btn-sm"
                        style={{
                            borderBottom: activeTab === key ? '2px solid var(--color-accent)' : '2px solid transparent',
                            borderRadius: 0, color: activeTab === key ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                            fontWeight: activeTab === key ? 600 : 400, paddingBottom: 'var(--space-3)',
                        }}
                    >
                        <Icon size={16} /> {label}
                    </button>
                ))}
            </div>

            {activeTab === 'profile' && <ProfileTab user={user} dispatch={dispatch} qc={qc} />}
            {activeTab === 'security' && <SecurityTab />}
            {activeTab === 'preferences' && <PreferencesTab user={user} dispatch={dispatch} />}
            {activeTab === 'data' && <DataTab />}
        </div>
    );
}

/* ---- Profile Tab ---- */
function ProfileTab({ user, dispatch, qc }: { user: any; dispatch: any; qc: any }) {
    const [name, setName] = useState(user?.name || '');
    const [saved, setSaved] = useState(false);

    const mutation = useMutation({
        mutationFn: (data: { name: string }) => api.put('/users/onboarding', {
            monthlyIncome: user?.monthlyIncome || 0,
            currency: user?.currency || 'USD',
            expenseCategories: user?.expenseCategories || DEFAULT_CATEGORIES,
            ...data,
        }),
        onSuccess: ({ data }) => {
            dispatch(setUser(data.data));
            qc.invalidateQueries({ queryKey: ['user'] });
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
        },
    });

    return (
        <div className="card glass" style={{ padding: 'var(--space-6)', maxWidth: 600 }}>
            <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-5)' }}>
                <User size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} /> Profile Information
            </h3>

            <div className="form-group">
                <label className="label">Email</label>
                <input className="input" value={user?.email || ''} disabled style={{ opacity: 0.6 }} />
                <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>Email cannot be changed</span>
            </div>

            <div className="form-group">
                <label className="label">Display Name</label>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <button
                    className="btn btn-primary"
                    onClick={() => mutation.mutate({ name })}
                    disabled={mutation.isPending || name === user?.name}
                >
                    {mutation.isPending ? <><Loader2 size={14} className="spin" /> Saving...</> : 'Save Changes'}
                </button>
                {saved && (
                    <span style={{ color: 'var(--color-success)', fontSize: 'var(--font-size-sm)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <CheckCircle2 size={14} /> Saved!
                    </span>
                )}
            </div>
        </div>
    );
}

/* ---- Security Tab ---- */
function SecurityTab() {
    const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrCode: string; otpauthUrl: string } | null>(null);
    const [mfaCode, setMfaCode] = useState('');
    const [copied, setCopied] = useState(false);

    const { data: userData } = useQuery({
        queryKey: ['user-me'],
        queryFn: () => api.get('/users/me').then((r) => r.data.data),
    });

    const mfaEnabled = userData?.mfaEnabled || false;

    const setupMutation = useMutation({
        mutationFn: () => api.post('/users/mfa/setup'),
        onSuccess: ({ data }) => setMfaSetup(data.data),
    });

    const verifyMutation = useMutation({
        mutationFn: (code: string) => api.post('/users/mfa/verify', { code }),
        onSuccess: () => { setMfaSetup(null); setMfaCode(''); },
    });

    const disableMutation = useMutation({
        mutationFn: () => api.delete('/users/mfa'),
    });

    function copySecret() {
        if (mfaSetup?.secret) {
            navigator.clipboard.writeText(mfaSetup.secret);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    }

    return (
        <div style={{ maxWidth: 600, display: 'grid', gap: 'var(--space-5)' }}>
            {/* MFA Card */}
            <div className="card glass" style={{ padding: 'var(--space-6)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)' }}>
                    <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Smartphone size={18} /> Two-Factor Authentication
                    </h3>
                    <span className={`badge badge-${mfaEnabled ? 'success' : 'warning'}`}>
                        {mfaEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                </div>

                <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
                    Add an extra layer of security using a TOTP authenticator app like Google Authenticator or Authy.
                </p>

                {!mfaEnabled && !mfaSetup && (
                    <button className="btn btn-primary" onClick={() => setupMutation.mutate()} disabled={setupMutation.isPending}>
                        {setupMutation.isPending ? <><Loader2 size={14} className="spin" /> Setting up...</> : 'Enable MFA'}
                    </button>
                )}

                {mfaSetup && (
                    <div style={{ marginTop: 'var(--space-4)' }}>
                        <div style={{ textAlign: 'center', marginBottom: 'var(--space-4)' }}>
                            <img
                                src={mfaSetup.qrCode}
                                alt="MFA QR Code"
                                style={{ width: 200, height: 200, borderRadius: 'var(--radius-md)', background: 'white', padding: 8 }}
                            />
                        </div>

                        <div style={{
                            background: 'var(--color-bg-secondary)', padding: 'var(--space-3)',
                            borderRadius: 'var(--radius-md)', fontSize: 'var(--font-size-sm)',
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            marginBottom: 'var(--space-4)',
                        }}>
                            <code style={{ letterSpacing: '0.1em', fontWeight: 600 }}>{mfaSetup.secret}</code>
                            <button className="btn btn-ghost btn-sm" onClick={copySecret}>
                                {copied ? <Check size={14} /> : <Copy size={14} />}
                            </button>
                        </div>

                        <div className="form-group">
                            <label className="label">Enter the 6-digit code from your app</label>
                            <input
                                className="input" placeholder="000000" maxLength={6}
                                value={mfaCode} onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                                style={{ letterSpacing: '0.3em', textAlign: 'center', fontWeight: 700, fontSize: 'var(--font-size-lg)' }}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                            <button className="btn btn-ghost" onClick={() => { setMfaSetup(null); setMfaCode(''); }}>Cancel</button>
                            <button
                                className="btn btn-primary"
                                disabled={mfaCode.length !== 6 || verifyMutation.isPending}
                                onClick={() => verifyMutation.mutate(mfaCode)}
                            >
                                {verifyMutation.isPending ? 'Verifying...' : 'Verify & Enable'}
                            </button>
                        </div>
                    </div>
                )}

                {mfaEnabled && (
                    <button
                        className="btn btn-ghost"
                        style={{ color: 'var(--color-danger)' }}
                        onClick={() => { if (confirm('Disable MFA? This reduces account security.')) disableMutation.mutate(); }}
                        disabled={disableMutation.isPending}
                    >
                        <Shield size={14} /> Disable MFA
                    </button>
                )}
            </div>

            {/* Password Card */}
            <div className="card glass" style={{ padding: 'var(--space-6)' }}>
                <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
                    <Eye size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} /> Password
                </h3>
                <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
                    Change your password — use a strong, unique password with at least 12 characters.
                </p>
                <button className="btn btn-ghost" disabled>
                    Change Password (Coming Soon)
                </button>
            </div>
        </div>
    );
}

/* ---- Preferences Tab ---- */
function PreferencesTab({ user, dispatch }: { user: any; dispatch: any }) {
    const [currency, setCurrency] = useState(user?.currency || 'USD');
    const [income, setIncome] = useState(String((user?.monthlyIncome || 0) / 100));
    const [categories, setCategories] = useState<string[]>(user?.expenseCategories || DEFAULT_CATEGORIES);
    const [newCat, setNewCat] = useState('');
    const [saved, setSaved] = useState(false);

    const mutation = useMutation({
        mutationFn: (data: { currency: string; monthlyIncome: number; expenseCategories: string[] }) =>
            api.put('/users/onboarding', data),
        onSuccess: ({ data }) => {
            dispatch(setUser(data.data));
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
        },
    });

    function addCategory() {
        const trimmed = newCat.trim();
        if (trimmed && !categories.includes(trimmed)) {
            setCategories([...categories, trimmed]);
            setNewCat('');
        }
    }

    function removeCategory(cat: string) {
        setCategories(categories.filter((c) => c !== cat));
    }

    function handleSave() {
        mutation.mutate({
            currency,
            monthlyIncome: Math.round(parseFloat(income || '0') * 100),
            expenseCategories: categories,
        });
    }

    return (
        <div style={{ maxWidth: 600, display: 'grid', gap: 'var(--space-5)' }}>
            {/* Currency & Income */}
            <div className="card glass" style={{ padding: 'var(--space-6)' }}>
                <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-5)' }}>
                    <Palette size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} /> Preferences
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                    <div className="form-group">
                        <label className="label">Currency</label>
                        <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                    <div className="form-group">
                        <label className="label">Monthly Income</label>
                        <input
                            className="input" type="number" step="0.01" min="0"
                            value={income} onChange={(e) => setIncome(e.target.value)} placeholder="0.00"
                        />
                    </div>
                </div>
            </div>

            {/* Expense Categories */}
            <div className="card glass" style={{ padding: 'var(--space-6)' }}>
                <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-5)' }}>
                    <Tag size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} /> Expense Categories
                </h3>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
                    {categories.map((cat) => (
                        <span key={cat} className="badge" style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: 'var(--space-1) var(--space-3)', fontSize: 'var(--font-size-sm)',
                        }}>
                            {cat}
                            <button
                                onClick={() => removeCategory(cat)}
                                style={{
                                    background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                                    color: 'var(--color-text-muted)', lineHeight: 1,
                                }}
                            >
                                ×
                            </button>
                        </span>
                    ))}
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <input
                        className="input" placeholder="New category name"
                        value={newCat} onChange={(e) => setNewCat(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }}
                        style={{ flex: 1 }}
                    />
                    <button className="btn btn-ghost" onClick={addCategory} disabled={!newCat.trim()}>Add</button>
                </div>
            </div>

            {/* Save */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <button className="btn btn-primary" onClick={handleSave} disabled={mutation.isPending}>
                    {mutation.isPending ? <><Loader2 size={14} className="spin" /> Saving...</> : 'Save Preferences'}
                </button>
                {saved && (
                    <span style={{ color: 'var(--color-success)', fontSize: 'var(--font-size-sm)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <CheckCircle2 size={14} /> Saved!
                    </span>
                )}
            </div>
        </div>
    );
}

/* ---- Data & Privacy Tab ---- */
function DataTab() {
    const [exporting, setExporting] = useState(false);

    async function exportData() {
        setExporting(true);
        try {
            const [txRes, acctRes] = await Promise.all([
                api.get('/transactions/export/csv', { responseType: 'blob' }),
                api.get('/accounts'),
            ]);

            // Download transactions CSV
            const url = window.URL.createObjectURL(txRes.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'nextledgr-transactions.csv';
            a.click();
            window.URL.revokeObjectURL(url);
        } catch {
            alert('Export failed. Please try again.');
        } finally {
            setExporting(false);
        }
    }

    return (
        <div style={{ maxWidth: 600, display: 'grid', gap: 'var(--space-5)' }}>
            {/* Export */}
            <div className="card glass" style={{ padding: 'var(--space-6)' }}>
                <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
                    <Download size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} /> Export Your Data
                </h3>
                <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
                    Download all your transaction data as a CSV file. This includes dates, amounts, categories, merchants, and tags.
                </p>
                <button className="btn btn-primary" onClick={exportData} disabled={exporting}>
                    {exporting ? <><Loader2 size={14} className="spin" /> Exporting...</> : <><Download size={14} /> Export Transactions (CSV)</>}
                </button>
            </div>

            {/* Delete Account */}
            <div className="card" style={{
                padding: 'var(--space-6)',
                border: '1px solid hsla(0, 70%, 50%, 0.2)',
                background: 'hsla(0, 70%, 50%, 0.05)',
            }}>
                <h3 style={{
                    fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)',
                    color: 'var(--color-danger)',
                }}>
                    <AlertTriangle size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} /> Danger Zone
                </h3>
                <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
                    Permanently delete your account and all associated data. This action cannot be undone.
                </p>
                <button className="btn btn-ghost" style={{ color: 'var(--color-danger)' }} disabled>
                    <Trash2 size={14} /> Delete Account (Coming Soon)
                </button>
            </div>
        </div>
    );
}
