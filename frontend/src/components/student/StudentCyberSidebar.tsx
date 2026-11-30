import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { 
  LayoutDashboard, BookOpen, Radio, 
  FileText, MessageSquare, Award,
  Settings, LogOut, Search, Plus, Star,
  Sun, Moon, X, Sparkles, Terminal, Briefcase
} from 'lucide-react';
import { logout } from '../../features/authSlice';
import { useBranding } from '../../hooks/useBranding';

interface StudentCyberSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StudentCyberSidebar: React.FC<StudentCyberSidebarProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { user } = useSelector((state: RootState) => state.auth);
  const { branding } = useBranding();

  // Strict track separation: Course students only have course data, live students have live data
  const isLiveRoute = location.pathname.startsWith('/live-student') || location.pathname.startsWith('/live');
  const studentType = (user as any)?.student_type || (user as any)?.student_profile?.student_type;

  const isStudentLive = 
    studentType === 'LIVE_CLASS' || 
    studentType === 'LIVE' || 
    localStorage.getItem('studentLiveMode') === 'true' ||
    isLiveRoute;

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const handlePrefetch = (path: string) => {
    try {
      if (path.includes('courses')) {
        queryClient.prefetchQuery({ queryKey: ['courses'], queryFn: async () => (await api.get('courses/')).data, staleTime: 1000 * 60 * 5 });
      } else if (path.includes('assignments')) {
        queryClient.prefetchQuery({ queryKey: ['student-assignments'], queryFn: async () => (await api.get('assignments/')).data, staleTime: 1000 * 60 * 5 });
      } else if (path.includes('certificates')) {
        queryClient.prefetchQuery({ queryKey: ['certificates'], queryFn: async () => (await api.get('certificates/')).data, staleTime: 1000 * 60 * 5 });
      } else if (path.includes('live')) {
        queryClient.prefetchQuery({ queryKey: ['live-classes'], queryFn: async () => (await api.get('courses/live/')).data, staleTime: 1000 * 60 * 5 });
      }
    } catch {
      // Background prefetch fail silently
    }
  };

  const basePath = isStudentLive ? '/live-student' : '/student';

  const dockItems = isStudentLive
    ? [
        { label: 'Dashboard', path: '/live-student/dashboard', icon: LayoutDashboard, exact: true },
        { label: 'Recorded Sessions', path: '/live-student/courses', icon: BookOpen },
        { label: 'Live Classes', path: '/live-student/meetings', icon: Radio },
        { label: 'Assignments', path: '/live-student/assignments', icon: FileText },
        { label: 'Projects & Internship', path: '/live-student/projects', icon: Briefcase },
        { label: 'Certificates', path: '/live-student/certificates', icon: Award },
        { label: 'Code Sandbox', path: '/live-student/sandbox', icon: Terminal },
        { label: 'Discussions & Q&A', path: '/live-student/forum', icon: MessageSquare },
      ]
    : [
        { label: 'Overview', path: '/student', icon: LayoutDashboard, exact: true },
        { label: 'Courses', path: '/student/courses', icon: BookOpen },
        { label: 'Doubt Sessions', path: '/student/meetings', icon: Radio },
        { label: 'Projects & Internship', path: '/student/projects', icon: Briefcase },
        { label: 'Certificates', path: '/student/certificates', icon: Award },
        { label: 'Code Sandbox', path: '/student/sandbox', icon: Terminal },
        { label: 'Q&A Forum', path: '/student/forum', icon: MessageSquare },
      ];

  const profilePath = isStudentLive ? '/live-student/profile' : '/student/profile';

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isOpen && (
        <div 
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden animate-fade-in"
        />
      )}

      {/* ── DESKTOP MINIMALIST LUXURY DOCK (Solvik style) ── */}
      <aside className="hidden md:flex fixed top-0 bottom-0 left-0 z-40 w-[68px] bg-[#0c0d12] border-r border-white/[0.07] flex-col items-center justify-between py-4 select-none">
        
        {/* Top: Neon Lime Solvik Emblem */}
        <div className="flex flex-col items-center gap-3">
          <button
            onClick={() => navigate(basePath)}
            className="relative w-11 h-11 rounded-xl flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all group bg-white/[0.06] border border-white/10"
            title={branding.title || 'LMS'}
          >
            <img 
              src={branding.logo_url || '/logo.png?v=4'} 
              alt={branding.title || 'HADESCORE'} 
              className="h-8 w-8 object-contain"
              onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png'; }}
            />
            <div className="absolute left-16 bg-[#181a20] text-[#c8f03c] text-[11px] font-bold px-2.5 py-1 rounded-md border border-white/10 opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap shadow-xl z-50">
              {branding.title || 'HADESCORE'}
            </div>
          </button>

          {/* Quick Search Action */}
          <button
            onClick={() => navigate(`${basePath}/courses`)}
            className="w-9 h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] text-white/50 hover:text-white flex items-center justify-center transition-all group relative"
            title="Search Catalog"
          >
            <Search size={16} />
            <div className="absolute left-14 bg-[#181a20] text-white text-[11px] font-medium px-2 py-1 rounded-md border border-white/10 opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap shadow-xl z-50">
              Search Courses
            </div>
          </button>

          {/* Enroll / Plus Action */}
          <button
            onClick={() => navigate(`${basePath}/courses`)}
            className="w-9 h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] text-white/50 hover:text-white flex items-center justify-center transition-all group relative"
            title="Explore Tracks"
          >
            <Plus size={16} />
            <div className="absolute left-14 bg-[#181a20] text-white text-[11px] font-medium px-2 py-1 rounded-md border border-white/10 opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap shadow-xl z-50">
              Browse Tracks
            </div>
          </button>
        </div>

        {/* Middle: Primary Navigation Dock Icons */}
        <div className="flex flex-col items-center gap-1.5 my-auto">
          {dockItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact 
              ? location.pathname === item.path 
              : location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onMouseEnter={() => handlePrefetch(item.path)}
                className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all group ${
                  isActive
                    ? 'bg-white/[0.12] text-white shadow-inner font-bold'
                    : 'text-white/40 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {/* Active Indicator bar */}
                {isActive && (
                  <span className="absolute -left-[14px] w-1.5 h-5 bg-[#c8f03c] rounded-r-full shadow-sm shadow-[#c8f03c]" />
                )}

                <Icon size={18} className={isActive ? 'text-[#c8f03c]' : 'text-current'} />

                {/* Floating Tooltip */}
                <div className="absolute left-14 bg-[#181a20] text-white text-[11px] font-medium px-2.5 py-1 rounded-md border border-white/10 opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap shadow-xl z-50">
                  {item.label}
                </div>
              </NavLink>
            );
          })}
        </div>

        {/* Bottom: Settings, Theme & Logout */}
        <div className="flex flex-col items-center gap-1.5 pt-2 border-t border-white/[0.06]">
          {/* Settings */}
          <NavLink
            to={profilePath}
            className={({ isActive }) => `relative w-9 h-9 rounded-xl flex items-center justify-center transition-all group ${
              isActive ? 'bg-white/[0.12] text-white' : 'text-white/40 hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Profile & Settings"
          >
            <Settings size={16} />
            <div className="absolute left-14 bg-[#181a20] text-white text-[11px] font-medium px-2 py-1 rounded-md border border-white/10 opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap shadow-xl z-50">
              Settings
            </div>
          </NavLink>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="w-9 h-9 rounded-xl text-rose-400/60 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-all group relative"
            title="Sign Out"
          >
            <LogOut size={16} />
            <div className="absolute left-14 bg-[#181a20] text-rose-400 text-[11px] font-medium px-2 py-1 rounded-md border border-white/10 opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap shadow-xl z-50">
              Sign Out
            </div>
          </button>
        </div>
      </aside>

      {/* ── MOBILE SLIDING DRAWER ── */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-[#0c0d12] border-r border-white/10 p-5 flex flex-col justify-between transition-transform duration-300 ease-in-out md:hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Drawer Header */}
          <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/10 p-1 border border-white/10 flex items-center justify-center">
                <img 
                  src={branding.logo_url || '/logo.png?v=4'} 
                  alt={branding.title || 'Brand'} 
                  className="w-7 h-7 object-contain"
                  onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png'; }}
                />
              </div>
              <div>
                <h3 className="text-white text-sm font-bold tracking-wide">{branding.title || 'HADESCORE'}</h3>
                <span className="text-[10px] text-white/50 uppercase tracking-widest font-mono">
                  {branding.subtitle || 'Student Space'}
                </span>
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Drawer Nav Items */}
          <nav className="space-y-1">
            {dockItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact 
                ? location.pathname === item.path 
                : location.pathname.startsWith(item.path);

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#c8f03c] text-black shadow-lg shadow-[#c8f03c]/20'
                      : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Drawer Footer */}
        <div className="pt-4 border-t border-white/10 space-y-2">
          <NavLink
            to={profilePath}
            onClick={onClose}
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white/70 hover:text-white hover:bg-white/[0.06] transition-all"
          >
            <Settings size={16} />
            <span>Profile & Settings</span>
          </NavLink>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition-all"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};
