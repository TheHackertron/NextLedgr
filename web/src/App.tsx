import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAppSelector, useAppDispatch, setUser, setLoading } from './store';
import api from './api';
import Login from './pages/Login';
import Register from './pages/Register';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Budgets from './pages/Budgets';
import Goals from './pages/Goals';
import Accounts from './pages/Accounts';
import Settings from './pages/Settings';
import Layout from './components/Layout';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { isAuthenticated, isLoading } = useAppSelector((s) => s.auth);
    if (isLoading) return <div className="empty-state"><div className="skeleton" style={{ width: 200, height: 20 }} /></div>;
    return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

export default function App() {
    const dispatch = useAppDispatch();
    const { isAuthenticated } = useAppSelector((s) => s.auth);

    useEffect(() => {
        const token = localStorage.getItem('accessToken');
        if (token) {
            api.get('/users/me')
                .then(({ data }) => dispatch(setUser(data.data)))
                .catch(() => { dispatch(setLoading(false)); });
        } else {
            dispatch(setLoading(false));
        }
    }, [dispatch]);

    return (
        <Routes>
            <Route path="/login" element={isAuthenticated ? <Navigate to="/" /> : <Login />} />
            <Route path="/register" element={isAuthenticated ? <Navigate to="/" /> : <Register />} />
            <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />

            <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/budgets" element={<Budgets />} />
                <Route path="/goals" element={<Goals />} />
                <Route path="/accounts" element={<Accounts />} />
                <Route path="/settings" element={<Settings />} />
            </Route>

            <Route path="*" element={<Navigate to="/" />} />
        </Routes>
    );
}
