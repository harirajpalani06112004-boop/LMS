import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

// Layouts & Auth
import DashboardLayout from '../layouts/DashboardLayout';
import LandingPage from '../views/landing/LandingPage';
import TrackDetailPage from '../views/landing/TrackDetailPage';
import LoginPage from '../views/auth/LoginPage';
import NotFoundPage from '../views/auth/NotFoundPage';
import VerifyCertificatePage from '../views/VerifyCertificatePage';

// Admin Pages
import AdminDashboard from '../views/admin/AdminDashboard';

// Staff Pages
import StaffDashboard from '../views/staff/StaffDashboard';

// Student Pages
import StudentDashboard from '../views/student/StudentDashboard';

// Hadescore Meet Video Conferencing Room
const MeetRoom = React.lazy(() => import('../views/meet/MeetRoom'));

interface GuardProps {
  children: React.ReactNode;
  allowedRoles: ('SUPER_ADMIN' | 'STAFF' | 'STUDENT')[];
}

const ProtectedRoute: React.FC<GuardProps> = ({ children, allowedRoles }) => {
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    // Graceful redirection to own landing point
    if (user.role === 'SUPER_ADMIN') return <Navigate to="/admin" replace />;
    if (user.role === 'STAFF') return <Navigate to="/staff" replace />;
    return <Navigate to="/student" replace />;
  }

  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Root Domain Landing Page & Public Curriculum Detail View */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/track/:slug" element={<TrackDetailPage />} />
      <Route path="/verify-certificate/:code" element={<VerifyCertificatePage />} />

      {/* Single Unified Login Portal */}
      <Route path="/login" element={<LoginPage />} />

      {/* Dedicated Login Routes — All Unified to /login */}
      <Route path="/admin/login" element={<Navigate to="/login" replace />} />
      <Route path="/staff/login" element={<Navigate to="/login" replace />} />
      <Route path="/student/login" element={<Navigate to="/login" replace />} />
      <Route path="/student/live-login" element={<Navigate to="/login" replace />} />
      <Route path="/live-login" element={<Navigate to="/login" replace />} />

      {/* Hadescore Meet Video Conference Room (Direct knock access & Host gate) */}
      <Route
        path="/meet/room/:roomId"
        element={
          <React.Suspense
            fallback={
              <div className="h-screen w-screen bg-[#f0f6fc] flex items-center justify-center text-slate-800">
                <div className="w-8 h-8 border-2 border-[#0052FF] border-t-transparent rounded-full animate-spin" />
              </div>
            }
          >
            <MeetRoom />
          </React.Suspense>
        }
      />

      {/* Authenticated Dashboard Core — Protected by DashboardLayout & ProtectedRoute */}
      <Route element={<DashboardLayout />}>
        {/* Super Admin Dashboard Routes */}
        <Route path="/admin/*" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminDashboard /></ProtectedRoute>} />

        {/* Staff Dashboard Routes */}
        <Route 
          path="/staff/*" 
          element={
            <ProtectedRoute allowedRoles={['STAFF', 'SUPER_ADMIN']}>
              <StaffDashboard />
            </ProtectedRoute>
          } 
        />

        {/* Staff Course Mode Routes (Parallel to /staff/* which is live mode by default) */}
        <Route 
          path="/staff/course/*" 
          element={
            <ProtectedRoute allowedRoles={['STAFF', 'SUPER_ADMIN']}>
              <StaffDashboard />
            </ProtectedRoute>
          } 
        />

        {/* Interactive Multi-Language Code Sandbox & IDE */}
        <Route path="/sandbox" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/sandbox" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />

        {/* Course Student Track Routes */}
        <Route path="/student" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/courses" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/meetings" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/doubts" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/doubt-sessions" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/live" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/assignments" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/projects" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/certificates" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/profile" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/achievements" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/leaderboard" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/forum" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/*" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />

        {/* Dedicated Live Student Track Routes (Strictly Isolated URLs) */}
        <Route path="/live-student" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/dashboard" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/videos" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/courses" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/sessions" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/meetings" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/live" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/assignments" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/projects" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/forum" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/sandbox" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/profile" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/achievements" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/leaderboard" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/*" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />

        {/* Fallback /live/* alias redirecting to /live-student */}
        <Route path="/live" element={<Navigate to="/live-student" replace />} />
        <Route path="/live/*" element={<Navigate to="/live-student" replace />} />
      </Route>

      {/* Global Fallback: Any unknown route shows 404 page */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

export default AppRoutes;
