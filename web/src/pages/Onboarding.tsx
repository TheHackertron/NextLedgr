import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, setUser } from '../store';
import api from '../api';
import { DollarSign, Globe, Tags, ChevronRight, ChevronLeft, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const DEFAULT_CATEGORIES = [
    'Housing', 'Transportation', 'Food & Dining', 'Utilities',
    'Healthcare', 'Entertainment', 'Shopping', 'Education',
    'Personal Care', 'Insurance', 'Savings', 'Travel',
    'Subscriptions', 'Gifts & Donations', 'Other',
];

const CURRENCIES = [
    { code: 'USD', name: 'US Dollar', symbol: '$' },
    { code: 'EUR', name: 'Euro', symbol: '€' },
    { code: 'GBP', name: 'British Pound', symbol: '£' },
    { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
    { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
    { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
    { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
    { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
];

export default function Onboarding() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [step, setStep] = useState(0);
    const [currency, setCurrency] = useState('USD');
    const [monthlyIncome, setMonthlyIncome] = useState('');
    const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES.slice(0, 8));
    const [loading, setLoading] = useState(false);

    const toggleCategory = (cat: string) => {
        setCategories((prev) =>
            prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
        );
    };

    const handleComplete = async () => {
        setLoading(true);
        try {
            const income = Math.round(parseFloat(monthlyIncome) * 100); // to cents
            const { data } = await api.put('/users/onboarding', {
                monthlyIncome: income,
                currency,
                expenseCategories: categories,
            });
            dispatch(setUser(data.data));
            navigate('/');
        } catch (err) {
            console.error('Onboarding failed', err);
        } finally {
            setLoading(false);
        }
    };

    const steps = [
        // Step 1: Currency
        <div key="currency">
            <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
                <Globe size={40} style={{ color: 'var(--color-accent)', marginBottom: 'var(--space-4)' }} />
                <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700 }}>Choose your currency</h2>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>This will be used as your default currency</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-3)' }}>
                {CURRENCIES.map((c) => (
                    <button
                        key={c.code}
                        onClick={() => setCurrency(c.code)}
                        style={{
                            padding: 'var(--space-4)',
                            background: currency === c.code ? 'var(--color-accent-glow)' : 'var(--color-bg-input)',
                            border: `2px solid ${currency === c.code ? 'var(--color-accent)' : 'var(--color-border)'}`,
                            borderRadius: 'var(--radius-md)',
                            cursor: 'pointer',
                            textAlign: 'left',
                            color: 'var(--color-text-primary)',
                            transition: 'all 150ms ease',
                        }}
                    >
                        <span style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700 }}>{c.symbol}</span>
                        <br />
                        <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>{c.name}</span>
                    </button>
                ))}
            </div>
        </div>,

        // Step 2: Income
        <div key="income">
            <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
                <DollarSign size={40} style={{ color: 'var(--color-accent)', marginBottom: 'var(--space-4)' }} />
                <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700 }}>Monthly income</h2>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>This helps us set smart budget suggestions</p>
            </div>
            <div className="form-group">
                <input
                    id="onboarding-income"
                    className="form-input"
                    type="number"
                    placeholder="e.g. 5000"
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(e.target.value)}
                    style={{ fontSize: 'var(--font-size-2xl)', textAlign: 'center', fontWeight: 700 }}
                />
                <p style={{ textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-sm)', marginTop: 'var(--space-2)' }}>
                    {CURRENCIES.find((c) => c.code === currency)?.symbol} per month (before tax)
                </p>
            </div>
        </div>,

        // Step 3: Categories
        <div key="categories">
            <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
                <Tags size={40} style={{ color: 'var(--color-accent)', marginBottom: 'var(--space-4)' }} />
                <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700 }}>Expense categories</h2>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>Select the categories that apply to you</p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                {DEFAULT_CATEGORIES.map((cat) => (
                    <button
                        key={cat}
                        onClick={() => toggleCategory(cat)}
                        style={{
                            padding: 'var(--space-2) var(--space-4)',
                            borderRadius: 'var(--radius-full)',
                            border: `1px solid ${categories.includes(cat) ? 'var(--color-accent)' : 'var(--color-border)'}`,
                            background: categories.includes(cat) ? 'var(--color-accent-glow)' : 'transparent',
                            color: categories.includes(cat) ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                            cursor: 'pointer',
                            fontSize: 'var(--font-size-sm)',
                            transition: 'all 150ms ease',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--space-1)',
                        }}
                    >
                        {categories.includes(cat) && <Check size={14} />}
                        {cat}
                    </button>
                ))}
            </div>
        </div>,
    ];

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--color-bg-primary)',
            padding: 'var(--space-4)',
        }}>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{ width: '100%', maxWidth: 520 }}
            >
                {/* Progress */}
                <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-8)' }}>
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            style={{
                                flex: 1,
                                height: 4,
                                borderRadius: 'var(--radius-full)',
                                background: i <= step ? 'var(--color-accent)' : 'var(--color-border)',
                                transition: 'background 300ms ease',
                            }}
                        />
                    ))}
                </div>

                <div className="card" style={{ padding: 'var(--space-8)' }}>
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={step}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.25 }}
                        >
                            {steps[step]}
                        </motion.div>
                    </AnimatePresence>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'var(--space-8)' }}>
                        <button
                            className="btn btn-ghost"
                            onClick={() => setStep((s) => s - 1)}
                            disabled={step === 0}
                            style={{ visibility: step === 0 ? 'hidden' : 'visible' }}
                        >
                            <ChevronLeft size={16} /> Back
                        </button>

                        {step < 2 ? (
                            <button
                                className="btn btn-primary"
                                onClick={() => setStep((s) => s + 1)}
                                disabled={step === 1 && !monthlyIncome}
                            >
                                Next <ChevronRight size={16} />
                            </button>
                        ) : (
                            <button
                                id="onboarding-complete"
                                className="btn btn-primary"
                                onClick={handleComplete}
                                disabled={loading || categories.length === 0}
                            >
                                {loading ? 'Setting up...' : 'Complete Setup'} <Check size={16} />
                            </button>
                        )}
                    </div>
                </div>
            </motion.div>
        </div>
    );
}
