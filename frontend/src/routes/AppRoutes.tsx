import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

// Layouts & Auth
import DashboardLayout from '../layouts/DashboardLayout';
import LoginPage from '../views/auth/LoginPage';
import MentorLoginPage from '../views/auth/MentorLoginPage';
import NotFoundPage from '../views/auth/NotFoundPage';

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
      {/* Root Domain Landing & Single Unified Login Portal */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Legacy & dedicated login paths all smoothly redirect to the single /login */}
      <Route path="/admin/login" element={<Navigate to="/login" replace />} />
      <Route path="/staff/login" element={<MentorLoginPage />} />
      <Route path="/student/login" element={<Navigate to="/login" replace />} />
      <Route path="/student/live-login" element={<Navigate to="/login" replace />} />
      <Route path="/live/login" element={<Navigate to="/login" replace />} />
      <Route path="/live-login" element={<Navigate to="/login" replace />} />
      <Route path="/live-student/login" element={<Navigate to="/login" replace />} />
      <Route path="/course/login" element={<Navigate to="/login" replace />} />
      <Route path="/course-login" element={<Navigate to="/login" replace />} />

      {/* Hadescore Meet Video Conference Room (Direct knock access & Host gate) */}
      <Route
        path="/meet/room/:roomId"
        element={
          <React.Suspense
            fallback={
              <div className="h-screen w-screen bg-[#111318] flex items-center justify-center text-[#f5f6f8]">
                <div className="w-8 h-8 border-2 border-[#8C6D52] border-t-transparent rounded-full animate-spin" />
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
        <Route path="/student/ide" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />

        {/* Course Student Track Routes */}
        <Route path="/student" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/courses" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/meetings" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/doubts" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/doubt-sessions" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/live" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/assignments" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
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
        <Route path="/live-student/forum" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/sandbox" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/ide" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/profile" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/achievements" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/leaderboard" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/live-student/*" element={<ProtectedRoute allowedRoles={['STUDENT', 'SUPER_ADMIN', 'STAFF']}><StudentDashboard /></ProtectedRoute>} />

        {/* Short /live/* aliases redirecting to /live-student */}
        <Route path="/live" element={<Navigate to="/live-student" replace />} />
        <Route path="/live/dashboard" element={<Navigate to="/live-student" replace />} />
        <Route path="/live/videos" element={<Navigate to="/live-student/courses" replace />} />
        <Route path="/live/courses" element={<Navigate to="/live-student/courses" replace />} />
        <Route path="/live/sessions" element={<Navigate to="/live-student/meetings" replace />} />
        <Route path="/live/meetings" element={<Navigate to="/live-student/meetings" replace />} />
        <Route path="/live/assignments" element={<Navigate to="/live-student/assignments" replace />} />
        <Route path="/live/forum" element={<Navigate to="/live-student/forum" replace />} />
        <Route path="/live/sandbox" element={<Navigate to="/live-student/sandbox" replace />} />
        <Route path="/live/profile" element={<Navigate to="/live-student/profile" replace />} />
        <Route path="/live/*" element={<Navigate to="/live-student" replace />} />
      </Route>

      {/* Global Fallback: Any unknown route shows 404 page */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

export default AppRoutes;
