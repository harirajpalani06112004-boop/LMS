import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import type { RootState } from '../../store';
import { logout } from '../../features/authSlice';
import api from '../../services/api';
import { useBranding } from '../../hooks/useBranding';
import { getInitials, cleanDisplayName, getDisplayRole } from '../../utils/stringUtils';
import {
  Users, BookOpen, Layers, Video, FileCheck, Award,
  LogOut, UserCheck, Film, Crown, Settings,
  X, Home, FileText, MessageSquare, Menu,
  HelpCircle, BarChart2, Mail, Calendar, FileEdit,
  MoreVertical, User, ChevronRight, Terminal, ShieldCheck, Briefcase,
} from 'lucide-react';

interface SidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  isCollapsed?: boolean;
  setIsCollapsed?: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
}

const ROOT_EMAILS = [
  'hadescore.apex.technologies@gmail.com',
  'harirajhadescoretech@gmail.com',
];

/* ─── Default admin colour tokens (Strictly preserved for Admin, 100% untouched) ─── */
const DEFAULT_C = {
  bg:          '#ffffff',
  bgPage:      '#f5f6f8',
  border:      '#e8eaed',
  textPrimary: '#1a1d23',
  textMuted:   '#6b7280',
  textFaint:   '#9ca3af',
  activeText:  '#ffffff',
  activeBg:    '#1a1d23',
  hoverBg:     '#f3f4f6',
  brandTeal:   '#009e86',
  brandTealBg: '#e6f7f4',
};

const Sidebar: React.FC<SidebarProps> = ({
  sidebarOpen,
  setSidebarOpen,
  isCollapsed = false,
  setIsCollapsed,
}) => {
  const { user } = useSelector((state: RootState) => state.auth);
  const { branding } = useBranding();
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isStaff = user?.role === 'STAFF' || (user?.role as any) === 'INSTRUCTOR' || location.pathname.startsWith('/staff');

  // Dynamic theme tokens: Staff Live uses Deep Forest Pine & Logo Green #009e86; Admin remains 100% untouched
  const C = useMemo(() => {
    if (isStaff) {
      return {
        bg:          '#06322b',          // Deep Forest Pine
        bgPage:      '#f2f8f5',          // Mint Frost Canvas
        border:      'rgba(255, 255, 255, 0.08)',
        textPrimary: '#ffffff',
        textMuted:   '#a7cbbf',          // Crisp Light Mint
        textFaint:   '#7aa89a',
        activeText:  '#ffffff',
        activeBg:    '#009e86',          // Exact Logo Green!
        hoverBg:     'rgba(255, 255, 255, 0.06)',
        brandTeal:   '#009e86',
        brandTealBg: 'rgba(0, 158, 134, 0.25)',
      };
    }
    return DEFAULT_C;
  }, [isStaff]);

  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const isRoot = user?.role === 'SUPER_ADMIN' &&
    ROOT_EMAILS.includes(user?.email?.toLowerCase().trim() || '');



  /* ── Live mode toggle ── */
  const liveModeKey = user?.role === 'SUPER_ADMIN' ? 'super_adminLiveMode' : 'staffLiveMode';
  const isCurrentLiveRoute = location.pathname.startsWith('/admin/live');
  const isCurrentCourseRoute = location.pathname.startsWith('/admin/course');

  const [isLiveClassMode, setIsLiveClassMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      if (location.pathname.startsWith('/admin/live')) return true;
      if (location.pathname.startsWith('/admin/course')) return false;
      return localStorage.getItem(liveModeKey) === 'true';
    }
    return false;
  });

  useEffect(() => {
    if (isCurrentLiveRoute) {
      setIsLiveClassMode(true);
      localStorage.setItem(liveModeKey, 'true');
    } else if (isCurrentCourseRoute) {
      setIsLiveClassMode(false);
      localStorage.setItem(liveModeKey, 'false');
    }
  }, [isCurrentLiveRoute, isCurrentCourseRoute, liveModeKey]);

  const toggleLiveClassMode = () => {
    const next = !isLiveClassMode;
    setIsLiveClassMode(next);
    localStorage.setItem(liveModeKey, String(next));
    window.dispatchEvent(new Event('storage'));
    if (user?.role === 'SUPER_ADMIN')
      navigate(next ? '/admin/live/dashboard' : '/admin/course/dashboard');
  };
  useEffect(() => {
    const h = () => {
      if (location.pathname.startsWith('/admin/live')) {
        setIsLiveClassMode(true);
      } else if (location.pathname.startsWith('/admin/course')) {
        setIsLiveClassMode(false);
      } else {
        setIsLiveClassMode(localStorage.getItem(liveModeKey) === 'true');
      }
    };
    window.addEventListener('storage', h);
    return () => window.removeEventListener('storage', h);
  }, [liveModeKey, location.pathname]);

  /* ── Close dropdown outside click ── */
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node))
        setProfileDropdownOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const profilePath = useMemo(() => {
    if (!user) return '';
    if (user.role === 'SUPER_ADMIN') return '/admin/profile';
    if (user.role === 'STAFF') return '/staff/profile';
    return '/student/profile';
  }, [user]);



  /* ── Menu items ── */
  const allMenuItems = useMemo(() => {
    if (!user) return [];

    const liveClassStaffMenu = [
      { label: 'Dashboard',                path: '/staff',                 icon: Home        },
      { label: 'Students',                 path: '/staff/students',        icon: Users       },
      { label: 'Live Classes',             path: '/staff/meet',            icon: Video       },
      { label: 'Recorded Sessions',        path: '/staff/recordings',      icon: Film        },
      { label: 'Assignments',              path: '/staff/live-assignments',icon: FileEdit   },
      { label: 'Projects & Internship',    path: '/staff/projects',        icon: Briefcase   },
      { label: 'Discussions & Q&A',        path: '/staff/forum',           icon: MessageSquare },
    ];

    const liveClassAdminMenu = [
      { label: 'Dashboard',                path: '/admin/live/dashboard',        icon: Home        },
      { label: 'Staff / Mentors',          path: '/admin/live/staff',            icon: Users       },
      { label: 'Mentor Assignments',       path: '/admin/live/mentor-assignments',icon: UserCheck  },
      { label: 'Categories',               path: '/admin/live/categories',       icon: Layers      },
      { label: 'Students',                 path: '/admin/live/students',         icon: Users       },
      { label: 'Live Classes',             path: '/admin/live/meet',             icon: Video       },
      { label: 'Recorded Sessions',        path: '/admin/live/recordings',       icon: Film        },
      { label: 'Assignments',              path: '/admin/live/assignments',      icon: FileEdit    },
      { label: 'Projects & Internship',    path: '/admin/live/projects',         icon: Briefcase   },
      { label: 'Certificates',             path: '/admin/live/certificates',     icon: Award       },
      { label: 'Discussions & Q&A',        path: '/admin/live/forum',            icon: MessageSquare },
    ];

    const courseAdminMenu = [
      { label: 'Dashboard',                path: '/admin/course/dashboard',      icon: Home        },
      { label: 'Students',                 path: '/admin/course/students',       icon: Users       },
      { label: 'Categories',               path: '/admin/course/categories',     icon: Layers      },
      { label: 'Courses',                  path: '/admin/course/courses',        icon: BookOpen    },
      { label: 'Doubt Clearing Sessions',  path: '/admin/course/meet',           icon: Video       },
      { label: 'Quizzes',                  path: '/admin/course/quizzes',        icon: HelpCircle  },
      { label: 'Assignments',              path: '/admin/course/assignments',    icon: FileCheck   },
      { label: 'Projects & Internship',    path: '/admin/course/projects',       icon: Briefcase   },
      { label: 'Certificates',             path: '/admin/course/certificates',   icon: Award       },
      { label: 'Discussions & Q&A',        path: '/admin/course/forum',          icon: MessageSquare },
      { label: 'Analytics & Reports',      path: '/admin/course/reports',        icon: BarChart2   },
      { label: 'Audit Logs',               path: '/admin/course/audit-logs',     icon: ShieldCheck },
      { label: 'Email Templates',          path: '/admin/course/email-templates',icon: Mail        },
    ];

    if (user.role === 'SUPER_ADMIN') {
      if (isLiveClassMode) return liveClassAdminMenu;
      if (isRoot) return [...courseAdminMenu, { label: 'Admin Accounts', path: '/admin/course/admin-manager', icon: Crown }];
      return courseAdminMenu;
    }
    if (user.role === 'STAFF') return liveClassStaffMenu;
    return [];
  }, [user, isLiveClassMode, isRoot]);

  const userName = useMemo(() => {
    const raw = cleanDisplayName(user, user?.role === 'SUPER_ADMIN' ? 'Hadescore Admin' : 'Staff Mentor');
    // Ensure absolutely NO email addresses leak into the display name
    const stripped = (raw || '')
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '')
      .replace(/\S+@\S+/g, '')
      .trim();
    if (stripped) return stripped;
    if (user?.first_name && !user.first_name.includes('@')) return user.first_name.trim();
    return user?.role === 'SUPER_ADMIN' ? 'Admin' : user?.role === 'STAFF' ? 'Mentor' : 'Student';
  }, [user]);
  const userRoleDisplay = getDisplayRole(user, isRoot);

  const toggleCollapse = () => { if (setIsCollapsed) setIsCollapsed(p => !p); };

  /* ── Active check ── */
  const isActive = (path: string) =>
    location.pathname === path ||
    (path !== '/admin' && path !== '/staff' && path !== '/' &&
      location.pathname.startsWith(`${path}/`));

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          style={{ background: 'rgba(0,0,0,0.25)' }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ══════════════════════ SIDEBAR ══════════════════════ */}
      <aside
        className={`
          fixed top-0 bottom-0 left-0 z-40 flex flex-col select-none
          transition-all duration-300 ease-in-out
          ${isCollapsed ? 'w-[280px] md:w-[64px]' : 'w-[280px] md:w-[248px]'}
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
        style={{
          background: C.bg,
          borderRight: `1px solid ${C.border}`,
        }}
      >
        {/* ── HEADER ── */}
        <div
          className="flex items-center shrink-0 px-4 py-4"
          style={{ borderBottom: `1px solid ${C.border}` }}
        >
          {/* Collapse toggle / Logo */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {isCollapsed ? (
              <>
                {/* Desktop Collapsed Logo button */}
                <button
                  onClick={toggleCollapse}
                  className="hidden md:flex h-10 w-10 rounded-xl items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95 mx-auto"
                  title="HADESCORE - Expand sidebar"
                >
                  <img
                    src={branding.logo_url || '/logo.png?v=4'}
                    alt="HADESCORE"
                    className="h-8 w-8 object-contain"
                    onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png?v=4'; }}
                  />
                </button>
                {/* Mobile Drawer Full Header (always visible on mobile even if desktop is collapsed) */}
                <div className="flex md:hidden items-center gap-3 min-w-0">
                  <div className="h-11 w-11 flex items-center justify-center shrink-0">
                    <img
                      src={branding.logo_url || '/logo.png?v=4'}
                      alt={branding.title || 'Brand'}
                      className="h-11 w-11 object-contain drop-shadow-sm"
                      onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png?v=4'; }}
                    />
                  </div>
                  <div className="min-w-0 flex flex-col justify-center">
                    <h2
                      className="font-display font-black text-lg tracking-wider uppercase truncate leading-tight"
                      style={{ color: isStaff ? '#ffffff' : '#0f172a' }}
                    >
                      {branding.title || 'HADESCORE'}
                    </h2>
                    <p className="text-[11px] font-bold truncate mt-0.5" style={{ color: isStaff ? '#34d399' : '#009e86' }}>
                      {branding.subtitle || 'Learn • Build • Grow'}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              /* Logo & Brand Name when expanded */
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 flex items-center justify-center shrink-0">
                  <img
                    src={branding.logo_url || '/logo.png?v=4'}
                    alt={branding.title || 'Brand'}
                    className="h-11 w-11 object-contain drop-shadow-sm"
                    onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png?v=4'; }}
                  />
                </div>
                <div className="min-w-0 flex flex-col justify-center">
                  <h2
                    className="font-display font-black text-lg tracking-wider uppercase truncate leading-tight"
                    style={{ color: isStaff ? '#ffffff' : '#0f172a' }}
                  >
                    {branding.title || 'HADESCORE'}
                  </h2>
                  <p className="text-[11px] font-bold truncate mt-0.5" style={{ color: isStaff ? '#34d399' : '#009e86' }}>
                    {branding.subtitle || 'Learn • Build • Grow'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Desktop collapse toggle (when expanded) */}
          {!isCollapsed && (
            <button
              onClick={toggleCollapse}
              className="hidden md:flex items-center justify-center h-7 w-7 rounded-lg transition-colors cursor-pointer shrink-0"
              style={{ color: C.textMuted }}
              onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              title="Collapse"
            >
              <Menu size={16} />
            </button>
          )}

          {/* Mobile close */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden flex items-center justify-center h-7 w-7 rounded-lg cursor-pointer"
            style={{ color: C.textMuted }}
          >
            <X size={16} />
          </button>
        </div>

        {/* ── NAV ITEMS ── */}
        <nav className={`flex-1 px-2 py-3 space-y-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] ${isCollapsed ? 'overflow-y-auto md:overflow-visible' : 'overflow-y-auto'}`}>
          {allMenuItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.label}
                to={item.path}
                onClick={() => { if (window.innerWidth < 768) setSidebarOpen(false); }}
                title={item.label}
                className={`relative flex items-center gap-3 px-2.5 py-2 rounded-[10px] text-[13px] font-medium transition-all duration-150 group z-10 hover:z-50 ${
                  isCollapsed ? 'md:justify-center' : ''
                }`}
                style={{
                  background:   active ? C.activeBg  : 'transparent',
                  color:        active ? C.activeText : C.textMuted,
                }}
                onMouseEnter={e => {
                  if (!active) (e.currentTarget as HTMLElement).style.background = C.hoverBg;
                }}
                onMouseLeave={e => {
                  if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent';
                }}
              >
                <Icon
                  size={16}
                  strokeWidth={active ? 2.5 : 1.8}
                  style={{ color: active ? C.activeText : C.textMuted, flexShrink: 0 }}
                />
                <span className={`truncate ${isCollapsed ? 'md:hidden' : 'inline'}`}>{item.label}</span>

                {/* Collapsed tooltip on desktop only */}
                {isCollapsed && (
                  <span
                    className="hidden md:flex absolute left-full ml-3 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shadow-xl opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 pointer-events-none z-50 items-center gap-1.5"
                    style={{ background: isStaff ? '#06322b' : '#0f172a', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' }}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${active ? 'bg-emerald-400' : 'bg-slate-400'}`} />
                    <span>{item.label}</span>
                    <div className="absolute right-full top-1/2 -translate-y-1/2 border-solid border-r-[6px] border-y-transparent border-y-[5px] border-l-0" style={{ borderRightColor: isStaff ? '#06322b' : '#0f172a' }} />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* ── BOTTOM SECTION ── */}
        <div
          className="px-2 pb-3 pt-2 space-y-0.5"
          style={{ borderTop: `1px solid ${C.border}` }}
        >
          {/* Live Class Mode Toggle (Super Admin only) */}
          {user?.role === 'SUPER_ADMIN' && (
            <button
              onClick={toggleLiveClassMode}
              title={isCollapsed ? (isLiveClassMode ? 'Exit Live Mode' : 'Live Class Mode') : undefined}
              className="relative w-full flex items-center gap-3 px-2.5 py-2 rounded-[10px] text-[13px] font-medium transition-all cursor-pointer text-left group"
              style={{
                background: isLiveClassMode ? C.brandTealBg : 'transparent',
                color: isLiveClassMode ? C.brandTeal : C.textMuted,
                justifyContent: isCollapsed ? 'center' : undefined,
              }}
              onMouseEnter={e => {
                if (!isLiveClassMode) (e.currentTarget as HTMLElement).style.background = C.hoverBg;
              }}
              onMouseLeave={e => {
                if (!isLiveClassMode) (e.currentTarget as HTMLElement).style.background = 'transparent';
              }}
            >
              <Video size={16} strokeWidth={1.8} style={{ flexShrink: 0 }} />
              {!isCollapsed && (
                <span className="truncate flex-1">
                  {isLiveClassMode ? 'Exit Live Mode' : 'Live Class Mode'}
                </span>
              )}
              {isCollapsed && (
                <span className="absolute left-full ml-3 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50"
                  style={{ background: C.activeBg, color: '#fff' }}>
                  {isLiveClassMode ? 'Exit Live Mode' : 'Live Class Mode'}
                </span>
              )}
            </button>
          )}

          {/* ── USER PROFILE ── */}
          <div className="relative" ref={profileMenuRef}>
            {isCollapsed ? (
              <>
                {/* Desktop Collapsed Profile Icon */}
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="hidden md:flex relative items-center justify-center w-full py-2 rounded-[10px] transition-all cursor-pointer group"
                  style={{ color: C.textMuted }}
                  onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <div
                    className="h-7 w-7 rounded-full flex items-center justify-center text-white text-[10px] font-black"
                    style={{ background: C.brandTeal }}
                  >
                    {getInitials(userName, 'HM')}
                  </div>
                  <span className="absolute left-full ml-3 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50"
                    style={{ background: C.activeBg, color: '#fff' }}>
                    {userName}
                  </span>
                </button>

                {/* Mobile Drawer Full Profile (always shows full details on mobile) */}
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex md:hidden w-full items-center gap-2.5 px-2.5 py-2 rounded-[10px] transition-all cursor-pointer text-left"
                  style={{ color: C.textMuted }}
                  onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <div
                    className="h-7 w-7 rounded-full flex items-center justify-center text-white text-[10px] font-black shrink-0"
                    style={{ background: C.brandTeal }}
                  >
                    {getInitials(userName, 'HM')}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-[12px] font-semibold truncate leading-tight" style={{ color: C.textPrimary }}>
                      {userName}
                    </p>
                    <p className="text-[10px] truncate mt-0.5" style={{ color: C.textFaint }}>
                      {userRoleDisplay}
                    </p>
                  </div>
                  <MoreVertical size={14} style={{ color: C.textFaint, flexShrink: 0 }} />
                </button>
              </>
            ) : (
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] transition-all cursor-pointer text-left"
                style={{ color: C.textMuted }}
                onMouseEnter={e => (e.currentTarget.style.background = C.hoverBg)}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <div
                  className="h-7 w-7 rounded-full flex items-center justify-center text-white text-[10px] font-black shrink-0"
                  style={{ background: C.brandTeal }}
                >
                  {getInitials(userName, 'HM')}
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-[12px] font-semibold truncate leading-tight" style={{ color: C.textPrimary }}>
                    {userName}
                  </p>
                  <p className="text-[10px] truncate mt-0.5" style={{ color: C.textFaint }}>
                    {userRoleDisplay}
                  </p>
                </div>
                <MoreVertical size={14} style={{ color: C.textFaint, flexShrink: 0 }} />
              </button>
            )}

            {/* Profile dropdown */}
            {profileDropdownOpen && (
              <div
                className={`absolute z-[100] rounded-2xl p-2 animate-scale-up shadow-2xl
                  ${isCollapsed ? 'bottom-full mb-2 left-0 right-0 md:bottom-0 md:left-full md:ml-2 md:w-52' : 'bottom-full mb-2 left-0 right-0'}`}
                style={{
                  background: isStaff ? '#06322b' : '#fff',
                  border: isStaff ? '1px solid rgba(255,255,255,0.14)' : `1px solid ${C.border}`,
                  boxShadow: '0 12px 36px rgba(0,0,0,0.25)',
                }}
              >
                {/* User info header */}
                <div className="px-3 py-2.5 mb-1" style={{ borderBottom: isStaff ? '1px solid rgba(255,255,255,0.1)' : `1px solid ${C.border}` }}>
                  <p className="text-[12px] font-black truncate" style={{ color: isStaff ? '#ffffff' : '#0f172a' }}>{userName}</p>
                  <span
                    className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider"
                    style={{ background: isStaff ? 'rgba(0,158,134,0.35)' : C.brandTealBg, color: isStaff ? '#34d399' : C.brandTeal }}
                  >
                    {userRoleDisplay}
                  </span>
                </div>

                <Link
                  to={profilePath}
                  onClick={() => setProfileDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer"
                  style={{ color: isStaff ? '#ffffff' : '#0f172a' }}
                  onMouseEnter={e => (e.currentTarget.style.background = isStaff ? 'rgba(255,255,255,0.1)' : '#f1f5f9')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <User size={15} style={{ color: isStaff ? '#34d399' : '#009e86' }} />
                  <span className="font-semibold">My Profile</span>
                </Link>

                {isRoot && (
                  <Link
                    to={isLiveClassMode ? '/admin/live/settings' : '/admin/course/settings'}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer"
                    style={{ color: isStaff ? '#ffffff' : '#0f172a' }}
                    onMouseEnter={e => (e.currentTarget.style.background = isStaff ? 'rgba(255,255,255,0.1)' : '#f1f5f9')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <Settings size={15} style={{ color: isStaff ? '#34d399' : '#009e86' }} />
                    <span className="font-semibold">System Settings</span>
                  </Link>
                )}

                <div className="h-px mx-1 my-1" style={{ background: isStaff ? 'rgba(255,255,255,0.1)' : C.border }} />

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer text-left"
                  style={{ color: '#f87171' }}
                  onMouseEnter={e => (e.currentTarget.style.background = isStaff ? 'rgba(239,68,68,0.15)' : '#fef2f2')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <LogOut size={14} style={{ color: '#f87171' }} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
