import React, { useState, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import type { RootState } from '../../store';
import { logout } from '../../features/authSlice';
import { Menu, User, Settings, LogOut, ChevronDown, Search, BookOpen, Video } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import NotificationCenter from '../student/NotificationCenter';
import { getInitials, cleanDisplayName, getDisplayRole } from '../../utils/stringUtils';
import { useBranding } from '../../hooks/useBranding';

interface TopHeaderProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

const TopHeader: React.FC<TopHeaderProps> = ({ sidebarOpen, setSidebarOpen }) => {
  const { user } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { branding } = useBranding();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  /* ── Course Mode vs Live Mode Sync ── */
  const liveModeKey = user?.role === 'SUPER_ADMIN' ? 'super_adminLiveMode' : 'staffLiveMode';
  const [isLiveMode, setIsLiveMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      if (location.pathname.startsWith('/admin/live')) return true;
      if (location.pathname.startsWith('/admin/course')) return false;
      return localStorage.getItem(liveModeKey) === 'true';
    }
    return false;
  });

  useEffect(() => {
    if (location.pathname.startsWith('/admin/live')) {
      setIsLiveMode(true);
    } else if (location.pathname.startsWith('/admin/course')) {
      setIsLiveMode(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    const handleStorage = () => {
      if (location.pathname.startsWith('/admin/live')) {
        setIsLiveMode(true);
      } else if (location.pathname.startsWith('/admin/course')) {
        setIsLiveMode(false);
      } else {
        setIsLiveMode(localStorage.getItem(liveModeKey) === 'true');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [liveModeKey, location.pathname]);

  const handleSwitchMode = (targetIsLive: boolean) => {
    setIsLiveMode(targetIsLive);
    localStorage.setItem(liveModeKey, String(targetIsLive));
    window.dispatchEvent(new Event('storage'));

    const pathname = location.pathname;
    if (targetIsLive) {
      if (pathname.includes('/admin/course/')) {
        const subpath = pathname.replace('/admin/course/', '');
        const validLivePaths = ['students', 'attendance', 'forum', 'meet', 'settings', 'audit-logs', 'email-templates', 'sandbox', 'categories'];
        if (validLivePaths.includes(subpath)) {
          navigate(`/admin/live/${subpath}`);
          return;
        }
      }
      navigate('/admin/live/dashboard');
    } else {
      if (pathname.includes('/admin/live/')) {
        const subpath = pathname.replace('/admin/live/', '');
        const validCoursePaths = ['students', 'attendance', 'forum', 'meet', 'settings', 'audit-logs', 'email-templates', 'sandbox', 'categories'];
        if (validCoursePaths.includes(subpath)) {
          navigate(`/admin/course/${subpath}`);
          return;
        }
      }
      navigate('/admin/course/dashboard');
    }
  };

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const handleLogout = () => {
    dispatch(logout());
    const role = user?.role;
    // Unified logout routing: Staff goes to /staff/login, everyone else to /login
    if (role === 'STAFF') {
      navigate('/staff/login');
    } else {
      navigate('/login');
    }
  };

  const profilePath = user?.role === 'SUPER_ADMIN' ? '/admin/profile'
    : user?.role === 'STAFF' ? '/staff/profile' : '/student/profile';
  const isRoot = user?.role === 'SUPER_ADMIN' &&
    user?.email?.toLowerCase().trim() === 'hadescore.apex.technologies@gmail.com';
  const roleLabel   = getDisplayRole(user, isRoot);
  const fullName    = cleanDisplayName(user, branding.title || 'Hadescore');

  return (
    <header
      className="sticky top-0 z-40 flex h-14 w-full items-center justify-between px-5 sm:px-7"
      style={{ background: '#ffffff', borderBottom: '1px solid #e8eaed', overflow: 'visible' }}
    >
      {/* Left — sidebar toggle & mobile brand display */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="rounded-lg p-1.5 transition-colors cursor-pointer"
          style={{ color: '#6b7280' }}
          onMouseEnter={e => (e.currentTarget.style.background = '#f3f4f6')}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
        >
          <Menu size={18} />
        </button>

        <div className="flex md:hidden items-center gap-2">
          <img
            src={branding.logo_url || '/logo.png?v=4'}
            alt={branding.title || 'Brand'}
            className="h-7 w-auto object-contain"
            onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png?v=4'; }}
          />
          <span className="font-display font-black text-xs uppercase tracking-wider text-slate-900 truncate max-w-[130px]">
            {branding.title || 'HADESCORE'}
          </span>
        </div>
      </div>

      {/* Centre — search */}
      <div className="flex-1 max-w-sm mx-4 hidden lg:block">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: '#9ca3af' }} />
          <input
            type="text" placeholder="Search…"
            className="w-full h-9 pl-9 pr-4 text-[13px] outline-none transition-all"
            style={{ background: '#f5f6f8', border: '1px solid #e8eaed', borderRadius: '10px', color: '#1a1d23' }}
            onFocus={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#009e86'; }}
            onBlur={e  => { e.currentTarget.style.background = '#f5f6f8'; e.currentTarget.style.borderColor = '#e8eaed'; }}
          />
        </div>
      </div>

      {/* Centre — Mode Switcher: Course Mode vs Live Mode (Super Admin & Staff) */}
      {(user?.role === 'SUPER_ADMIN' || user?.role === 'STAFF') && (
        <div className="flex items-center mx-2 sm:mx-3">
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <button
              type="button"
              onClick={() => handleSwitchMode(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                !isLiveMode
                  ? 'bg-white dark:bg-card text-slate-900 dark:text-foreground shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Switch to Course Learning Platform Mode"
            >
              <BookOpen size={13} className={!isLiveMode ? 'text-teal-600' : 'text-slate-400'} />
              <span>Course Mode</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                isLiveMode
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Switch to Live Mentoring & Sessions Mode"
            >
              <Video size={13} className={isLiveMode ? 'text-white' : 'text-slate-400'} />
              <span>Live Mode</span>
              {isLiveMode && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse ml-0.5" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Right — notifications + profile */}
      <div className="flex items-center gap-2" ref={ref}>
        <NotificationCenter />

        <div className="relative">
          <button
            onClick={() => setOpen(!open)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer"
            style={{ border: '1px solid #e8eaed' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#f5f6f8')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            <div className="h-7 w-7 rounded-full flex items-center justify-center text-white text-[10px] font-black shrink-0"
              style={{ background: '#009e86' }}>
              {getInitials(fullName, 'HM')}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-[12px] font-semibold leading-tight" style={{ color: '#1a1d23' }}>{fullName}</p>
              <p className="text-[10px] leading-none mt-0.5" style={{ color: '#009e86' }}>{roleLabel}</p>
            </div>
            <ChevronDown size={12} style={{ color: '#9ca3af' }}
              className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity:0, y:6, scale:0.97 }}
                animate={{ opacity:1, y:0, scale:1 }}
                exit={{ opacity:0, y:4, scale:0.97 }}
                transition={{ duration:0.14 }}
                className="absolute right-0 mt-2 w-56 rounded-xl p-1.5 z-50"
                style={{ background:'#fff', border:'1px solid #e8eaed', boxShadow:'0 8px 30px rgba(0,0,0,0.10)' }}
              >
                {/* User summary */}
                <div className="px-3 py-2.5 mb-1" style={{ borderBottom: '1px solid #f0f0f0' }}>
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full flex items-center justify-center text-white text-[10px] font-black shrink-0"
                      style={{ background: '#009e86' }}>
                      {getInitials(fullName, 'HM')}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold truncate" style={{ color: '#1a1d23' }}>{fullName}</p>
                      <p className="text-[10px] truncate font-semibold" style={{ color: '#009e86' }}>{roleLabel}</p>
                    </div>
                  </div>
                </div>

                <Link to={profilePath} onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium cursor-pointer"
                  style={{ color: '#4b5563' }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#f5f6f8')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                  <User size={13} style={{ color: '#9ca3af' }} />
                  <span>My Profile</span>
                </Link>

                {isRoot && (
                  <Link to="/admin/settings" onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium cursor-pointer"
                    style={{ color: '#4b5563' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f5f6f8')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                    <Settings size={13} style={{ color: '#9ca3af' }} />
                    <span>System Settings</span>
                  </Link>
                )}

                <div className="h-px mx-2 my-1" style={{ background: '#f0f0f0' }} />

                <button onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium cursor-pointer text-left"
                  style={{ color: '#ef4444' }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#fef2f2')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                  <LogOut size={13} />
                  <span>Sign Out</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};

export default TopHeader;
