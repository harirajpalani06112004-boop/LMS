import React, { useState } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import Sidebar from '../components/shared/Sidebar';
import { StudentCyberHeader } from '../components/student/StudentCyberHeader';
import { StudentVerticalDock } from '../components/student/StudentVerticalDock';
import LiveClassReminderBanner from '../components/student/LiveClassReminderBanner';
import { useStudentSecurity } from '../hooks/useStudentSecurity';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import NotificationCenter from '../components/student/NotificationCenter';
import { Menu, Bell } from 'lucide-react';
import { studentTheme as theme } from '../views/student/theme';

const DashboardLayout: React.FC = () => {
  const location = useLocation();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const isStudent = user?.role === 'STUDENT';
  const isStaff = user?.role === 'STAFF';

  const isLiveRoute = location.pathname.startsWith('/live-student') || location.pathname.startsWith('/live');
  const studentType = (user as any)?.student_type || (user as any)?.student_profile?.student_type;
  const isLiveStudent = isStudent && (
    studentType === 'LIVE' || 
    studentType === 'LIVE_CLASS' || 
    (typeof window !== 'undefined' && localStorage.getItem('studentLiveMode') === 'true') ||
    isLiveRoute
  );

  // Security: Disable right-click & developer shortcut keys for Students ONLY
  useStudentSecurity(isStudent);

  // Network Status Monitor (silent reconnect toasts)
  useNetworkStatus();

  // Mobile drawer state
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Desktop Collapsed Sidebar state (persistent)
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('sidebar_collapsed') === 'true';
    }
    return false;
  });

  const toggleCollapsed = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('sidebar_collapsed', String(next));
      }
      return next;
    });
  };

  // Security: If not authenticated, redirect to login page AFTER all hooks have executed
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className={`min-h-screen overflow-x-clip relative ${
      isStudent 
        ? 'student-ambient-bg' 
        : isStaff 
          ? 'staff-live-ambient-bg' 
          : 'admin-ambient-bg'
    }`}>

      {/* Staff & Admin Modern Floating 4-Corner Curved Glass Sidebar */}
      {!isStudent && (
        <Sidebar 
          sidebarOpen={sidebarOpen} 
          setSidebarOpen={setSidebarOpen} 
          isCollapsed={isCollapsed}
          setIsCollapsed={toggleCollapsed}
        />
      )}

      {/* Main Content Area */}
      <div className={`flex flex-col min-h-screen w-full transition-all duration-300 ${
        isStudent
          ? ''
          : isCollapsed
            ? 'pl-0 md:pl-[64px]'
            : 'pl-0 md:pl-[248px]'
      }`}>
        {isStudent ? (
          <div className="w-full flex-1 flex flex-col bg-transparent">
            <StudentCyberHeader />
            {/* Height spacer for fixed top navbar */}
            <div className="h-16 sm:h-[72px] shrink-0" aria-hidden="true" />
            <LiveClassReminderBanner />
            <div className="flex-1 w-full flex items-start px-2 sm:px-6 lg:px-8 pt-6 sm:pt-9 pb-8">
              <StudentVerticalDock />
              <main className="flex-1 min-w-0 pb-24 sm:pb-6 sm:pl-16 lg:pl-20 max-w-full overflow-x-hidden">
                <Outlet />
              </main>
            </div>
          </div>
        ) : (
          <div className="w-full flex-1 flex flex-col min-w-0">
            {/* Top Action Header Bar for Admin / Staff with Sleek Minimalist Notification Button */}
            <header className="w-full px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between bg-white/80 md:bg-transparent backdrop-blur-md md:backdrop-blur-none border-b border-stone-200/60 md:border-0 sticky top-0 z-20 select-none">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="md:hidden p-2 rounded-xl bg-white border border-stone-200 text-stone-700 hover:text-stone-900 transition-colors pointer-events-auto shadow-xs cursor-pointer flex items-center justify-center"
                  title="Open Sidebar"
                >
                  <Menu size={17} />
                </button>
                {isStaff && (
                  <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[#006b5b] text-[10px] font-extrabold uppercase tracking-wider shadow-2xs pointer-events-auto">
                    <span className="w-2 h-2 rounded-full bg-[#009e86] animate-pulse"></span>
                    <span>Live Mentor Track</span>
                  </div>
                )}
              </div>

              {/* Top-Right: Compact Floating Notification Button */}
              <div className="flex items-center gap-3">
                <div className="relative pointer-events-auto">
                  <NotificationCenter
                    dropdownPlacement="top-right"
                    customTrigger={(unreadCount, toggleOpen) => (
                      <button
                        onClick={toggleOpen}
                        className="relative w-8 h-8 rounded-full bg-white border border-stone-200/90 flex items-center justify-center text-stone-700 hover:text-stone-900 hover:bg-stone-50 transition-all cursor-pointer shadow-xs"
                        title="Notifications"
                      >
                        <Bell size={14} />
                        {unreadCount > 0 && (
                          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-slate-900 text-white text-[8px] font-black flex items-center justify-center shadow-xs border-2 border-white">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </button>
                    )}
                  />
                </div>
              </div>
            </header>

            <main className="flex-1 w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-6 max-w-full overflow-x-hidden">
              <Outlet />
            </main>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardLayout;
