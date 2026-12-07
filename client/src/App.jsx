import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import StudentDashboard from './pages/StudentDashboard';
import CreateTicket from './pages/CreateTicket';
import TicketsPage from './pages/TicketsPage';
import TicketDetails from './pages/TicketDetails';
import Profile from './pages/Profile';
import StaffDashboard from './pages/StaffDashboard';
import MyWork from './pages/MyWork';
import Reports from './pages/Reports';
import ManageUsers from './pages/ManageUsers';
import { HelpCenter, ArticlePage, ArticleEditor } from './pages/HelpCenter';
import NotFound from './pages/NotFound';

// Only logged-in users can see these pages. Optional "roles" limits a page to certain roles.
function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="center-screen"><Loading /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen"><Loading /></div>;
  if (user) return <Navigate to="/" replace />;
  return children;
}

// Same login for everyone; each role lands on its own dashboard.
function Home() {
  const { isStaff } = useAuth();
  return <Navigate to={isStaff ? '/staff' : '/dashboard'} replace />;
}

const STAFF = ['technician', 'admin'];

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />

      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Home />} />
        <Route path="dashboard" element={<Protected roles={['student']}><StudentDashboard /></Protected>} />
        <Route path="tickets" element={<TicketsPage />} />
        <Route path="tickets/new" element={<CreateTicket />} />
        <Route path="tickets/:id" element={<TicketDetails />} />
        <Route path="profile" element={<Profile />} />
        <Route path="help" element={<HelpCenter />} />
        <Route path="help/new" element={<Protected roles={STAFF}><ArticleEditor /></Protected>} />
        <Route path="help/:id" element={<ArticlePage />} />
        <Route path="help/:id/edit" element={<Protected roles={STAFF}><ArticleEditor /></Protected>} />

        <Route path="staff" element={<Protected roles={STAFF}><StaffDashboard /></Protected>} />
        <Route path="staff/my-work" element={<Protected roles={STAFF}><MyWork /></Protected>} />
        <Route path="staff/reports" element={<Protected roles={STAFF}><Reports /></Protected>} />
        <Route path="staff/users" element={<Protected roles={['admin']}><ManageUsers /></Protected>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
