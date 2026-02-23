import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAppDispatch, setUser } from '../store';
import api from '../api';
import { TrendingUp, Mail, Lock, User } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Register() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const { data } = await api.post('/users/register', { name, email, password });
            localStorage.setItem('accessToken', data.data.accessToken);
            dispatch(setUser(data.data.user));
            navigate('/onboarding');
        } catch (err: any) {
            setError(err.response?.data?.error || 'Registration failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--color-bg-primary)',
            padding: 'var(--space-4)',
        }}>
            <div style={{
                position: 'fixed', top: '-20%', left: '-10%', width: 600, height: 600,
                borderRadius: '50%', background: 'radial-gradient(circle, hsla(270, 70%, 60%, 0.06) 0%, transparent 70%)', pointerEvents: 'none',
            }} />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                style={{ width: '100%', maxWidth: 420 }}
            >
                <div style={{ textAlign: 'center', marginBottom: 'var(--space-10)' }}>
                    <div style={{
                        width: 56, height: 56, borderRadius: 'var(--radius-lg)',
                        background: 'linear-gradient(135deg, var(--color-accent), hsl(270, 70%, 60%))',
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        marginBottom: 'var(--space-4)', boxShadow: '0 0 40px hsla(168, 80%, 46%, 0.3)',
                    }}>
                        <TrendingUp size={28} color="white" strokeWidth={2.5} />
                    </div>
                    <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700 }}>Create your account</h1>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)', marginTop: 'var(--space-2)' }}>
                        Start managing your finances with NextLedgr
                    </p>
                </div>

                <div className="card" style={{ padding: 'var(--space-8)' }}>
                    <form onSubmit={handleSubmit}>
                        {error && (
                            <div style={{
                                padding: 'var(--space-3) var(--space-4)', background: 'hsla(354, 85%, 60%, 0.1)',
                                border: '1px solid hsla(354, 85%, 60%, 0.3)', borderRadius: 'var(--radius-md)',
                                color: 'var(--color-danger)', fontSize: 'var(--font-size-sm)', marginBottom: 'var(--space-5)',
                            }}>{error}</div>
                        )}

                        <div className="form-group">
                            <label className="form-label">Full Name</label>
                            <div style={{ position: 'relative' }}>
                                <User size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                                <input id="register-name" className="form-input" type="text" placeholder="John Doe" value={name}
                                    onChange={(e) => setName(e.target.value)} required style={{ paddingLeft: 40 }} />
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Email</label>
                            <div style={{ position: 'relative' }}>
                                <Mail size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                                <input id="register-email" className="form-input" type="email" placeholder="you@example.com" value={email}
                                    onChange={(e) => setEmail(e.target.value)} required style={{ paddingLeft: 40 }} />
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Password</label>
                            <div style={{ position: 'relative' }}>
                                <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                                <input id="register-password" className="form-input" type="password" placeholder="Min 8 chars, uppercase, number, special" value={password}
                                    onChange={(e) => setPassword(e.target.value)} required minLength={8} style={{ paddingLeft: 40 }} />
                            </div>
                            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: 'var(--space-1)' }}>
                                Must contain uppercase, lowercase, number, and special character
                            </p>
                        </div>

                        <button id="register-submit" type="submit" className="btn btn-primary btn-lg" disabled={loading}
                            style={{ width: '100%', marginTop: 'var(--space-2)' }}>
                            {loading ? 'Creating account...' : 'Create Account'}
                        </button>
                    </form>
                </div>

                <p style={{ textAlign: 'center', marginTop: 'var(--space-6)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                    Already have an account? <Link to="/login" style={{ fontWeight: 500 }}>Sign in</Link>
                </p>
            </motion.div>
        </div>
    );
}
