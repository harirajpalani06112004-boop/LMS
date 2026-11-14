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
  const isStudentLive = 
    (user as any)?.student_type === 'LIVE_CLASS' || 
    (user as any)?.student_type === 'LIVE' || 
    (user as any)?.student_profile?.student_type === 'LIVE_CLASS' ||
    (user as any)?.student_profile?.student_type === 'LIVE' ||
    localStorage.getItem('studentLiveMode') === 'true' ||
    Boolean((user as any)?.enrolled_categories?.length) ||
    Boolean((user as any)?.student_profile?.enrolled_categories?.length) ||
    location.pathname.startsWith('/live-student') ||
    location.pathname.startsWith('/live');

  const studentInitials = getInitials(cleanDisplayName(user), 'ST');

  return (
    <header 
      className={`sticky top-0 z-40 w-full px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 select-none flex items-center justify-between gap-4 transition-all duration-200 ${
        isStudentLive
          ? 'bg-[#FFF9F2]/95 backdrop-blur-xl border-b border-orange-100/90 shadow-[0_4px_20px_-4px_rgba(234,88,12,0.04)]'
          : 'bg-[#FAF7F2]/95 backdrop-blur-xl border-b border-stone-200/80 shadow-[0_4px_20px_-4px_rgba(120,105,90,0.04)]'
      }`}
    >
      
      {/* ── LEFT: Mobile Toggle & Brand Emblem ── */}
      <div className="flex items-center gap-3 sm:gap-4">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 rounded-xl bg-white/70 hover:bg-white/90 border border-white/80 text-stone-700 transition-colors cursor-pointer"
            title="Open Menu"
          >
            <Menu size={18} />
          </button>
        )}

        {/* Brand Name & Big Logo */}
        <div 
          onClick={() => navigate(isStudentLive ? '/live-student' : '/student')}
          className="flex items-center gap-2.5 cursor-pointer group hover:opacity-90 transition-all shrink-0"
        >
          <div className="relative">
            <img 
              src={branding.logo_url || '/logo.png?v=4'} 
              alt={branding.title || 'Brand Logo'} 
              className="h-9 sm:h-10 w-auto object-contain drop-shadow-sm group-hover:scale-105 transition-transform"
              onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png'; }}
            />
          </div>
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-2">
              <span className="text-stone-900 font-black text-xs sm:text-base tracking-wider uppercase leading-none">
                {branding.title || 'HADESCORE'}
              </span>
              <span className={`text-[8px] sm:text-[9px] font-black px-1.5 sm:px-2 py-0.5 rounded-full leading-none shadow-xs ${
                isStudentLive
                  ? 'text-orange-950 bg-orange-100/90 border border-orange-300/80'
                  : 'text-amber-950 bg-amber-100/90 border border-amber-300/80'
              }`}>
                STUDENT
              </span>
            </div>
            <span className="hidden sm:block text-[9px] sm:text-[10px] text-stone-500 font-semibold tracking-tight mt-0.5">
              {branding.subtitle || 'Learn • Build • Grow'}
            </span>
          </div>
        </div>
      </div>

      {/* ── RIGHT: Static Track Badge, Notifications & User Avatar ── */}
      <div className="flex items-center gap-2.5">
        
        {/* Track Badge */}
        <div
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black border tracking-wider uppercase backdrop-blur-md shrink-0 shadow-xs ${
            isStudentLive
              ? 'bg-orange-50/90 border-orange-200 text-orange-800'
              : 'bg-white/90 border-stone-200/90 text-stone-800'
          }`}
        >
          {isStudentLive ? (
            <>
              <Wifi size={11} className="text-orange-600 animate-pulse" />
              <span>LIVE TRACK</span>
            </>
          ) : (
            <>
              <BookOpen size={11} className="text-stone-700" />
              <span>COURSE TRACK</span>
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
                className="relative w-8 h-8 rounded-full bg-white/70 border border-white/80 flex items-center justify-center text-stone-700 hover:text-stone-900 hover:bg-white/90 transition-all cursor-pointer shadow-xs backdrop-blur-md"
                title="Notifications"
              >
                <Bell size={14} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-4.5 px-1 rounded-full bg-slate-900 text-white text-[9px] font-black flex items-center justify-center shadow-xs border-2 border-white">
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
          className="relative cursor-pointer group"
          title="My Profile & Settings"
        >
          <div className="w-8 h-8 rounded-full bg-stone-900 text-amber-50 font-black text-xs flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform ring-2 ring-white">
            {studentInitials}
          </div>
          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-amber-600 ring-2 ring-white" />
        </div>

      </div>

    </header>
  );
};
