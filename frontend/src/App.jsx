import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/layout/AppShell.jsx';
import { useAuth } from './hooks/useAuth.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import PracticePage from './pages/PracticePage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import TopicListPage from './pages/TopicListPage.jsx';
import TopicReaderPage from './pages/TopicReaderPage.jsx';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/topics" element={<TopicListPage />} />
        <Route path="/topics/:slug" element={<TopicReaderPage />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/practice/:slug" element={<PracticePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
