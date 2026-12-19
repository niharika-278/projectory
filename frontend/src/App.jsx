import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';

// Auth pages
import LoginPage from './pages/auth/LoginPage';
import ActivatePage from './pages/auth/ActivatePage';

// Dashboard pages
import StudentDashboard from './pages/dashboard/StudentDashboard';
import FacultyDashboard from './pages/dashboard/FacultyDashboard';
import CoordinatorDashboard from './pages/dashboard/CoordinatorDashboard';

// Shared pages
import ProjectsList from './pages/projects/ProjectsList';
import ProjectDetail from './pages/projects/ProjectDetail';
import FacultyListPage from './pages/faculty/FacultyListPage';
import FacultyProfilePage from './pages/faculty/FacultyProfilePage';
import NotificationsPage from './pages/notifications/NotificationsPage';

// Student pages
import TeamsPage from './pages/teams/TeamsPage';
import MentorRequestsStudentPage from './pages/mentorrequests/MentorRequestsStudentPage';
import NewMentorRequestPage from './pages/mentorrequests/NewMentorRequestPage';

// Faculty pages
import MentorRequestsFacultyPage from './pages/mentorrequests/MentorRequestsFacultyPage';
import EvaluationsPage from './pages/evaluations/EvaluationsPage';

// Coordinator pages
import StudentsPage from './pages/coordinator/StudentsPage';
import FacultyManagementPage from './pages/coordinator/FacultyManagementPage';
import SemestersPage from './pages/coordinator/SemestersPage';
import CoordMentorRequestsPage from './pages/coordinator/CoordMentorRequestsPage';
import CoordEvaluationsPage from './pages/coordinator/CoordEvaluationsPage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin h-8 w-8 border-4 border-orange-600 border-t-transparent rounded-full" />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

function DashboardRouter() {
  const { user } = useAuth();
  if (user?.role === 'coordinator') return <CoordinatorDashboard />;
  if (user?.role === 'faculty') return <FacultyDashboard />;
  return <StudentDashboard />;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/activate" element={<ActivatePage />} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* Protected */}
      <Route path="/dashboard" element={
        <ProtectedRoute>
          <AppLayout><DashboardRouter /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Projects */}
      <Route path="/projects" element={
        <ProtectedRoute>
          <AppLayout><ProjectsList /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/projects/:id" element={
        <ProtectedRoute>
          <AppLayout><ProjectDetail /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Faculty browse */}
      <Route path="/faculty" element={
        <ProtectedRoute>
          <AppLayout><FacultyListPage /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/faculty/profile" element={
        <ProtectedRoute roles={['faculty', 'coordinator']}>
          <AppLayout><FacultyProfilePage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Teams (student) */}
      <Route path="/teams" element={
        <ProtectedRoute roles={['student']}>
          <AppLayout><TeamsPage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Mentor requests - student */}
      <Route path="/mentor-requests" element={
        <ProtectedRoute roles={['student']}>
          <AppLayout><MentorRequestsStudentPage /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/mentor-requests/new" element={
        <ProtectedRoute roles={['student']}>
          <AppLayout><NewMentorRequestPage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Mentor requests - faculty */}
      <Route path="/mentor-requests/faculty" element={
        <ProtectedRoute roles={['faculty', 'coordinator']}>
          <AppLayout><MentorRequestsFacultyPage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Evaluations - faculty panel member */}
      <Route path="/evaluations" element={
        <ProtectedRoute roles={['faculty', 'coordinator']}>
          <AppLayout><EvaluationsPage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Notifications */}
      <Route path="/notifications" element={
        <ProtectedRoute>
          <AppLayout><NotificationsPage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Coordinator routes */}
      <Route path="/coordinator/students" element={
        <ProtectedRoute roles={['coordinator']}>
          <AppLayout><StudentsPage /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/coordinator/faculty" element={
        <ProtectedRoute roles={['coordinator']}>
          <AppLayout><FacultyManagementPage /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/coordinator/semesters" element={
        <ProtectedRoute roles={['coordinator']}>
          <AppLayout><SemestersPage /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/coordinator/mentor-requests" element={
        <ProtectedRoute roles={['coordinator']}>
          <AppLayout><CoordMentorRequestsPage /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/coordinator/evaluations" element={
        <ProtectedRoute roles={['coordinator']}>
          <AppLayout><CoordEvaluationsPage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: { fontSize: '14px', maxWidth: '380px' },
            success: { iconTheme: { primary: '#ea580c', secondary: 'white' } },
          }}
        />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
