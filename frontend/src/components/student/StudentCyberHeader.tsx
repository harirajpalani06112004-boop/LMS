import React from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import type { RootState } from '../../store';
import { 
  Wifi, BookOpen, Menu, Bell
} from 'lucide-react';
import NotificationCenter from './NotificationCenter';
import { getInitials, cleanDisplayName } from '../../utils/stringUtils';
import { useBranding } from '../../hooks/useBranding';

interface StudentCyberHeaderProps {
  onToggleSidebar?: () => void;
}

export const StudentCyberHeader: React.FC<StudentCyberHeaderProps> = ({ onToggleSidebar }) => {
  const { user } = useSelector((state: RootState) => state.auth);
  const navigate = useNavigate();
  const location = useLocation();
  const { branding } = useBranding();

  // Strict Track Separation: Course Student stays Course Student, Live Student stays Live Student.
  const isLiveRoute = location.pathname.startsWith('/live-student') || location.pathname.startsWith('/live');
  const studentType = (user as any)?.student_type || (user as any)?.student_profile?.student_type;

  const isStudentLive = 
    studentType === 'LIVE_CLASS' || 
    studentType === 'LIVE' || 
    localStorage.getItem('studentLiveMode') === 'true' ||
    isLiveRoute;

  const studentInitials = getInitials(cleanDisplayName(user), 'ST');

  return (
    <header 
      className="fixed top-0 left-0 right-0 z-40 w-full h-16 sm:h-[72px] px-3 sm:px-6 lg:px-8 select-none flex items-center justify-between gap-2 sm:gap-4 transition-all duration-200 bg-[#f0f6fc]/90 backdrop-blur-xl border-b border-blue-100/70 shadow-[0_4px_20px_-4px_rgba(20,60,140,0.04)]"
    >
      
      {/* ── LEFT: Mobile Toggle & Brand Emblem ── */}
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-1.5 rounded-xl bg-white/70 hover:bg-white/90 border border-white/80 text-slate-700 transition-colors cursor-pointer"
            title="Open Menu"
          >
            <Menu size={17} />
          </button>
        )}

        {/* Brand Name & Big Logo */}
        <div 
          onClick={() => navigate(isStudentLive ? '/live-student' : '/student')}
          className="flex items-center gap-2 cursor-pointer group hover:opacity-90 transition-all shrink min-w-0"
        >
          <div className="relative shrink-0">
            <img 
              src={branding.logo_url || '/logo.png?v=4'} 
              alt={branding.title || 'Brand Logo'} 
              className="h-8 sm:h-10 w-auto object-contain drop-shadow-sm group-hover:scale-105 transition-transform"
              onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png'; }}
            />
          </div>
          <div className="flex flex-col justify-center min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-slate-900 font-black text-xs sm:text-base tracking-wider uppercase leading-none truncate">
                {branding.title || 'HADESCORE'}
              </span>
              <span className="text-[7.5px] sm:text-[9px] font-black px-1.5 sm:px-2 py-0.5 rounded-full leading-none shadow-xs text-blue-700 bg-blue-100/90 border border-blue-200 shrink-0">
                STUDENT
              </span>
            </div>
            <span className="hidden sm:block text-[9px] sm:text-[10px] text-slate-500 font-semibold tracking-tight mt-0.5 truncate">
              {branding.subtitle || 'Learn • Build • Grow'}
            </span>
          </div>
        </div>
      </div>

      {/* ── RIGHT: Static Track Badge, Notifications & User Avatar ── */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        
        {/* Track Badge */}
        <div className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-black border tracking-wider uppercase backdrop-blur-md shrink-0 bg-white/95 border-blue-100 text-slate-800 shadow-2xs">
          {isStudentLive ? (
            <>
              <Wifi size={11} className="text-[#0052FF] animate-pulse shrink-0" />
              <span className="font-extrabold text-[#0052FF] hidden sm:inline">LIVE TRACK</span>
              <span className="font-extrabold text-[#0052FF] sm:hidden">LIVE</span>
            </>
          ) : (
            <>
              <BookOpen size={11} className="text-[#0052FF] shrink-0" />
              <span className="font-extrabold text-slate-900 hidden sm:inline">COURSE TRACK</span>
              <span className="font-extrabold text-slate-900 sm:hidden">COURSE</span>
            </>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <NotificationCenter
            dropdownPlacement="top-right"
            customTrigger={(unreadCount, toggleOpen) => (
              <button
                onClick={toggleOpen}
                className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 border border-white flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-white transition-all cursor-pointer shadow-2xs backdrop-blur-md"
                title="Notifications"
              >
                <Bell size={13} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 px-0.5 rounded-full bg-[#0052FF] text-white text-[8px] font-black flex items-center justify-center shadow-xs border border-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            )}
          />
        </div>

        {/* Student Avatar Initials */}
        <div
          onClick={() => navigate(isStudentLive ? '/live-student/profile' : '/student/profile')}
          className="relative cursor-pointer group shrink-0"
          title="My Profile & Settings"
        >
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-900 text-white font-black text-xs flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform ring-2 ring-white">
            {studentInitials}
          </div>
          <span className="absolute bottom-0 right-0 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
        </div>

      </div>

    </header>
  );
};
