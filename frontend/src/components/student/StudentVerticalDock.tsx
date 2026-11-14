import React from 'react';
import { useSelector } from 'react-redux';
import { useLocation, NavLink } from 'react-router-dom';
import type { RootState } from '../../store';
import { 
  LayoutGrid, BookOpen, Video, Award, 
  Terminal, MessageSquare, Film, Radio, FileCheck
} from 'lucide-react';

export const StudentVerticalDock: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const location = useLocation();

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

  const navItems = isStudentLive
    ? [
        { label: 'Dashboard', path: '/live-student', exact: true, icon: LayoutGrid },
        { label: 'Recorded Sessions', path: '/live-student/courses', icon: Film },
        { label: 'Live Classes', path: '/live-student/meetings', icon: Video },
        { label: 'Assignments', path: '/live-student/assignments', icon: FileCheck },
        { label: 'Playground', path: '/live-student/sandbox', icon: Terminal },
        { label: 'Discussions & Q&A', path: '/live-student/forum', icon: MessageSquare },
      ]
    : [
        { label: 'Dashboard', path: '/student', exact: true, icon: LayoutGrid },
        { label: 'My Courses', path: '/student/courses', icon: BookOpen },
        { label: 'Doubt Clearing Sessions', path: '/student/meetings', icon: Video },
        { label: 'Certificates', path: '/student/certificates', icon: Award },
        { label: 'Playground', path: '/student/sandbox', icon: Terminal },
        { label: 'Community', path: '/student/forum', icon: MessageSquare },
      ];

  return (
    <aside 
      className="fixed bottom-3 sm:bottom-auto inset-x-3 sm:inset-x-auto sm:left-4 lg:left-6 sm:top-1/2 sm:-translate-y-1/2 max-w-md sm:max-w-none mx-auto sm:mx-0 left-0 right-0 sm:right-auto shrink-0 select-none z-40 pb-[env(safe-area-inset-bottom,0px)] transition-all duration-300"
      aria-label="Student Navigation Dock"
    >
      <nav 
        className={`flex flex-row sm:flex-col justify-around sm:justify-center items-center gap-1.5 sm:gap-4.5 p-2 sm:p-2.5 py-2 sm:py-5 backdrop-blur-2xl rounded-2xl sm:rounded-3xl transition-all ${
          isStudentLive
            ? 'bg-white/95 sm:bg-white/85 border border-orange-100/90 shadow-[0_12px_40px_rgba(234,88,12,0.12)]'
            : 'bg-white/95 sm:bg-white/85 border border-stone-200/80 sm:border-white/90 shadow-[0_12px_40px_rgba(120,105,90,0.12)]'
        }`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? location.pathname === item.path
            : location.pathname.startsWith(item.path);

          return (
            <div key={item.path} className="relative group flex flex-col items-center justify-center">
              <NavLink
                to={item.path}
                className={`relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-2xl transition-all duration-200 cursor-pointer ${
                  isActive
                    ? isStudentLive
                      ? 'bg-orange-500/15 text-orange-600 border border-orange-500/35 shadow-xs scale-105'
                      : 'bg-amber-500/15 text-amber-900 border border-amber-500/35 shadow-xs scale-105'
                    : isStudentLive
                      ? 'text-stone-500 hover:text-orange-950 hover:bg-orange-50/80 active:scale-95 border border-transparent'
                      : 'text-stone-500 hover:text-stone-950 hover:bg-stone-100/80 active:scale-95 border border-transparent'
                }`}
                aria-label={item.label}
              >
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.7} />
              </NavLink>

              {/* Active Indicator (Mobile: bottom glowing pill, Desktop: left glowing bar) */}
              {isActive && (
                <span 
                  className={`absolute -bottom-1 sm:bottom-auto sm:-left-2 sm:top-1/2 sm:-translate-y-1/2 transition-all ${
                    isStudentLive
                      ? 'w-4 h-1 sm:w-1 sm:h-5 rounded-full bg-gradient-to-r sm:bg-gradient-to-b from-orange-500 to-amber-500 shadow-[0_0_8px_rgba(249,115,22,0.6)]'
                      : 'w-4 h-1 sm:w-1 sm:h-5 rounded-full bg-gradient-to-r sm:bg-gradient-to-b from-amber-600 to-orange-600 shadow-[0_0_8px_rgba(217,119,6,0.6)]'
                  }`} 
                />
              )}

              {/* Right-Floating Tooltip on Hover (Desktop Only) */}
              <div 
                className="hidden sm:flex absolute left-full ml-3.5 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-stone-900 text-orange-50 text-xs font-bold rounded-xl shadow-xl pointer-events-none opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-all duration-150 whitespace-nowrap z-50 items-center"
              >
                {/* Small triangle arrow on the left */}
                <div className="absolute right-full top-1/2 -translate-y-1/2 border-solid border-r-stone-900 border-r-[5px] border-y-transparent border-y-[5px] border-l-0" />
                <span>{item.label}</span>
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
};

export default StudentVerticalDock;

