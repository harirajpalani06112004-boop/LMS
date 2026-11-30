import React, { Suspense, lazy } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';

// Smooth skeleton fallback during tab transition
const TabFallback: React.FC = () => (
  <div className="w-full space-y-6 animate-pulse p-6">
    <div className="h-8 w-64 bg-slate-200/60 dark:bg-slate-800/60 rounded-xl"></div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="h-32 bg-slate-200/50 dark:bg-slate-800/50 rounded-2xl"></div>
      <div className="h-32 bg-slate-200/50 dark:bg-slate-800/50 rounded-2xl"></div>
      <div className="h-32 bg-slate-200/50 dark:bg-slate-800/50 rounded-2xl"></div>
    </div>
    <div className="h-80 bg-slate-200/40 dark:bg-slate-800/40 rounded-2xl"></div>
  </div>
);

// Dynamic Lazy Tabs
const DashboardTab = lazy(() => import('./tabs/DashboardTab').then(m => ({ default: m.DashboardTab })));
const StaffManagementTab = lazy(() => import('./tabs/StaffManagementTab').then(m => ({ default: m.StaffManagementTab })));
const StudentManagementTab = lazy(() => import('./tabs/StudentManagementTab').then(m => ({ default: m.StudentManagementTab || m.default })));
const CategoriesTab = lazy(() => import('./tabs/CategoriesTab').then(m => ({ default: m.CategoriesTab })));
const CoursesTab = lazy(() => import('./tabs/CoursesTab').then(m => ({ default: m.CoursesTab })));
const ModulesTab = lazy(() => import('./tabs/ModulesTab').then(m => ({ default: m.ModulesTab })));
const LessonsTab = lazy(() => import('./tabs/LessonsTab').then(m => ({ default: m.LessonsTab })));
const VideoLibraryTab = lazy(() => import('./tabs/VideoLibraryTab').then(m => ({ default: m.VideoLibraryTab })));
const QuizTab = lazy(() => import('./tabs/QuizzesTab').then(m => ({ default: (m.QuizzesTab || m.QuizTab) })));
const AssignmentTab = lazy(() => import('./tabs/AssignmentsTab').then(m => ({ default: (m.AssignmentsTab || m.AssignmentTab) })));
const CertificateTab = lazy(() => import('./tabs/CertificatesTab').then(m => ({ default: (m.CertificatesTab || m.CertificateTab) })));
const AttendanceTab = lazy(() => import('./tabs/AttendanceTab').then(m => ({ default: m.AttendanceTab })));
const LiveClassesTab = lazy(() => import('./tabs/LiveClassesTab').then(m => ({ default: m.LiveClassesTab })));
const LiveAssignmentsTab = lazy(() => import('./tabs/LiveAssignmentsTab').then(m => ({ default: m.LiveAssignmentsTab })));
const AnnouncementsTab = lazy(() => import('./tabs/AnnouncementsTab').then(m => ({ default: m.AnnouncementsTab })));
const DiscussionTab = lazy(() => import('./tabs/DiscussionTab').then(m => ({ default: m.DiscussionTab })));
const ReportsTab = lazy(() => import('./tabs/ReportsTab').then(m => ({ default: m.ReportsTab })));
const AuditLogsTab = lazy(() => import('./tabs/AuditLogsTab').then(m => ({ default: m.AuditLogsTab })));
const SystemSettingsTab = lazy(() => import('./tabs/SystemSettingsTab').then(m => ({ default: m.SystemSettingsTab })));
const EmailTemplatesTab = lazy(() => import('./tabs/EmailTemplatesTab').then(m => ({ default: m.EmailTemplatesTab })));
const SecurityCenterTab = lazy(() => import('./tabs/SecurityCenterTab').then(m => ({ default: m.SecurityCenterTab })));
const ProfileTab = lazy(() => import('./tabs/ProfileTab').then(m => ({ default: m.ProfileTab })));
const SettingsTab = lazy(() => import('./tabs/SettingsTab').then(m => ({ default: m.SettingsTab })));
const MentorAssignmentsTab = lazy(() => import('./tabs/MentorAssignmentsTab').then(m => ({ default: m.MentorAssignmentsTab })));
const AdminManagerTab = lazy(() => import('./tabs/AdminAccountsTab').then(m => ({ default: (m.AdminAccountsTab || m.AdminManagerTab) })));
const CodeSandboxTab = lazy(() => import('../student/tabs/CodeSandboxTab').then(m => ({ default: m.CodeSandboxTab || m.default })));
const MeetTab = lazy(() => import('./tabs/MeetTab').then(m => ({ default: m.MeetTab || m.default })));
const LiveRecordingsTab = lazy(() => import('./tabs/LiveRecordingsTab').then(m => ({ default: m.LiveRecordingsTab || m.default })));
const AdminProjectsTab = lazy(() => import('./tabs/AdminProjectsTab').then(m => ({ default: m.AdminProjectsTab })));

const DashboardTabWrapper: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isLive = location.pathname.startsWith('/admin/live');

  return (
    <DashboardTab
      liveMode={isLive}
      onNavigate={(tab) => {
        const prefix = isLive ? '/admin/live' : '/admin/course';
        navigate(`${prefix}/${tab}`);
      }}
    />
  );
};

const RootSettingsGuard: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const isRoot = user?.role === 'SUPER_ADMIN' && 
    ['hadescore.apex.technologies@gmail.com', 'harirajhadescoretech@gmail.com'].includes(user?.email?.toLowerCase().trim() || '');
  if (!isRoot) {
    return <Navigate to="/admin" replace />;
  }
  return <SystemSettingsTab />;
};

const RootAdminManagerGuard: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const isRoot = user?.role === 'SUPER_ADMIN' && 
    ['hadescore.apex.technologies@gmail.com', 'harirajhadescoretech@gmail.com'].includes(user?.email?.toLowerCase().trim() || '');
  if (!isRoot) {
    return <Navigate to="/admin" replace />;
  }
  return <AdminManagerTab />;
};

const RootRedirect: React.FC = () => {
  const isLiveClassMode = localStorage.getItem('super_adminLiveMode') === 'true';
  return <Navigate to={isLiveClassMode ? '/admin/live/dashboard' : '/admin/course/dashboard'} replace />;
};

const AdminDashboard: React.FC = () => {
  React.useEffect(() => {
    // Preload tab chunks in background for 0ms transitions
    import('./tabs/DashboardTab');
    import('./tabs/StaffManagementTab');
    import('./tabs/StudentManagementTab');
    import('./tabs/CategoriesTab');
    import('./tabs/CoursesTab');
    import('./tabs/LiveRecordingsTab');
    import('./tabs/ModulesTab');
    import('./tabs/LessonsTab');
    import('./tabs/VideoLibraryTab');
    import('./tabs/QuizzesTab');
    import('./tabs/AssignmentsTab');
    import('./tabs/CertificatesTab');
    import('./tabs/AttendanceTab');
    import('./tabs/LiveClassesTab');
    import('./tabs/LiveAssignmentsTab');
    import('./tabs/AnnouncementsTab');
        import('./tabs/DiscussionTab');
    import('./tabs/ReportsTab');
    import('./tabs/SystemSettingsTab');
    import('./tabs/EmailTemplatesTab');
    import('./tabs/SecurityCenterTab');
    import('./tabs/ProfileTab');
    import('./tabs/SettingsTab');
    import('./tabs/MentorAssignmentsTab');
    import('./tabs/AdminAccountsTab');
  }, []);

  return (
    <div className="relative">
      <Suspense fallback={<TabFallback />}>
        <Routes>
          {/* Default Root Redirect */}
          <Route index element={<RootRedirect />} />

          {/* Dedicated Course Admin Routes */}
          <Route path="course" element={<DashboardTabWrapper />} />
          <Route path="course/dashboard" element={<DashboardTabWrapper />} />
          <Route path="course/students" element={<StudentManagementTab type="COURSE" />} />
          <Route path="course/attendance" element={<Navigate to="/admin/course/dashboard" replace />} />
          <Route path="course/categories" element={<CategoriesTab type="COURSE" />} />
          <Route path="course/courses" element={<CoursesTab isRecordingsMode={false} />} />
          <Route path="course/modules" element={<ModulesTab />} />
          <Route path="course/lessons" element={<LessonsTab />} />
          <Route path="course/videos" element={<VideoLibraryTab />} />
          <Route path="course/live" element={<MeetTab mode="COURSE" />} />
          <Route path="course/meet" element={<MeetTab mode="COURSE" />} />
          <Route path="course/quizzes" element={<QuizTab />} />
          <Route path="course/assignments" element={<AssignmentTab />} />
          <Route path="course/projects" element={<AdminProjectsTab mode="COURSE" />} />
          <Route path="course/certificates" element={<CertificateTab mode="COURSE" />} />
          <Route path="course/forum" element={<DiscussionTab type="COURSE" />} />
          <Route path="course/reports" element={<ReportsTab mode="COURSE" />} />
          <Route path="course/audit-logs" element={<AuditLogsTab />} />
          <Route path="course/email-templates" element={<EmailTemplatesTab />} />
          <Route path="course/notifications" element={<Navigate to="/admin/course/students" replace />} />
          <Route path="course/admin-manager" element={<RootAdminManagerGuard />} />
          <Route path="course/sandbox" element={<CodeSandboxTab />} />
          <Route path="course/settings" element={<RootSettingsGuard />} />

          {/* Dedicated Live Admin Routes */}
          <Route path="live" element={<DashboardTabWrapper />} />
          <Route path="live/dashboard" element={<DashboardTabWrapper />} />
          <Route path="live/staff" element={<StaffManagementTab />} />
          <Route path="live/categories" element={<CategoriesTab type="LIVE" />} />
          <Route path="live/students" element={<StudentManagementTab type="LIVE" />} />
          <Route path="live/sessions" element={<MeetTab mode="LIVE" />} />
          <Route path="live/meet" element={<MeetTab mode="LIVE" />} />
          <Route path="live/recordings" element={<LiveRecordingsTab isAdmin={true} />} />
          <Route path="live/assignments" element={<LiveAssignmentsTab />} />
          <Route path="live/projects" element={<AdminProjectsTab mode="LIVE" />} />
          <Route path="live/certificates" element={<CertificateTab mode="LIVE" />} />
          <Route path="live/attendance" element={<AttendanceTab type="LIVE" />} />
          <Route path="live/mentor-assignments" element={<MentorAssignmentsTab />} />
          <Route path="live/forum" element={<DiscussionTab type="LIVE" />} />
          <Route path="live/reports" element={<ReportsTab mode="LIVE" />} />
          <Route path="live/audit-logs" element={<AuditLogsTab />} />
          <Route path="live/email-templates" element={<EmailTemplatesTab />} />
          <Route path="live/notifications" element={<Navigate to="/admin/live/students" replace />} />
          <Route path="live/sandbox" element={<CodeSandboxTab />} />
          <Route path="live/settings" element={<RootSettingsGuard />} />

          {/* Shared / General Admin Routes */}
          <Route path="sandbox" element={<CodeSandboxTab />} />
          <Route path="profile" element={<ProfileTab />} />
          <Route path="notifications" element={<Navigate to="/admin" replace />} />
          <Route path="settings" element={<RootSettingsGuard />} />
          <Route path="security" element={<SecurityCenterTab />} />
          <Route path="audit-logs" element={<AuditLogsTab />} />
          <Route path="preferences" element={<SettingsTab />} />
          <Route path="meet" element={<MeetTab />} />

          {/* Wildcard Fallback */}
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </Suspense>
    </div>
  );
};

export default AdminDashboard;
