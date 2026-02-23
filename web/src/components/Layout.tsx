import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAppSelector } from '../store';
import { Navigate } from 'react-router-dom';

export default function Layout() {
    const { user } = useAppSelector((s) => s.auth);

    // Redirect to onboarding if not completed
    if (user && !user.onboardingCompleted) {
        return <Navigate to="/onboarding" />;
    }

    return (
        <div className="app-layout">
            <Sidebar />
            <main className="main-content">
                <Outlet />
            </main>
        </div>
    );
}
