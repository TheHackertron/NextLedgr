import { NavLink, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector, logout } from '../store';
import api from '../api';
import {
    LayoutDashboard, ArrowLeftRight, PiggyBank, Target,
    Settings, LogOut, TrendingUp, Landmark,
} from 'lucide-react';

const navItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
    { path: '/budgets', label: 'Budgets', icon: PiggyBank },
    { path: '/goals', label: 'Goals', icon: Target },
    { path: '/accounts', label: 'Accounts', icon: Landmark },
    { path: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { user } = useAppSelector((s) => s.auth);

    const handleLogout = async () => {
        try { await api.post('/users/logout'); } catch { }
        dispatch(logout());
        navigate('/login');
    };

    return (
        <aside style={{
            position: 'fixed',
            left: 0,
            top: 0,
            bottom: 0,
            width: 'var(--sidebar-width)',
            background: 'var(--color-bg-secondary)',
            borderRight: '1px solid var(--color-border)',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 100,
            padding: 'var(--space-6) 0',
        }}>
            {/* Logo */}
            <div style={{
                padding: '0 var(--space-6)',
                marginBottom: 'var(--space-8)',
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-3)',
            }}>
                <div style={{
                    width: 36,
                    height: 36,
                    borderRadius: 'var(--radius-md)',
                    background: 'linear-gradient(135deg, var(--color-accent), hsl(210, 85%, 60%))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}>
                    <TrendingUp size={20} color="hsl(222, 47%, 8%)" strokeWidth={2.5} />
                </div>
                <span style={{
                    fontSize: 'var(--font-size-xl)',
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                    background: 'linear-gradient(135deg, var(--color-accent), hsl(210, 85%, 60%))',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                }}>
                    NextLedgr
                </span>
            </div>

            {/* Navigation */}
            <nav style={{ flex: 1, padding: '0 var(--space-3)' }}>
                {navItems.map(({ path, label, icon: Icon }) => (
                    <NavLink
                        key={path}
                        to={path}
                        end={path === '/'}
                        style={({ isActive }) => ({
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--space-3)',
                            padding: 'var(--space-3) var(--space-4)',
                            marginBottom: 'var(--space-1)',
                            borderRadius: 'var(--radius-md)',
                            fontSize: 'var(--font-size-sm)',
                            fontWeight: isActive ? 600 : 400,
                            color: isActive ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                            background: isActive ? 'var(--color-bg-card)' : 'transparent',
                            textDecoration: 'none',
                            transition: 'all 150ms ease',
                        })}
                    >
                        <Icon size={18} />
                        {label}
                    </NavLink>
                ))}
            </nav>

            {/* User section */}
            <div style={{
                padding: 'var(--space-4) var(--space-6)',
                borderTop: '1px solid var(--color-border)',
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                    marginBottom: 'var(--space-3)',
                }}>
                    <div style={{
                        width: 32,
                        height: 32,
                        borderRadius: 'var(--radius-full)',
                        background: 'linear-gradient(135deg, var(--color-accent), hsl(270, 70%, 60%))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 'var(--font-size-sm)',
                        fontWeight: 700,
                        color: 'white',
                    }}>
                        {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <div>
                        <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 500 }}>{user?.name || 'User'}</div>
                        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>{user?.email || ''}</div>
                    </div>
                </div>
                <button
                    onClick={handleLogout}
                    className="btn btn-ghost btn-sm"
                    style={{ width: '100%', justifyContent: 'flex-start' }}
                >
                    <LogOut size={14} />
                    Log Out
                </button>
            </div>
        </aside>
    );
}
