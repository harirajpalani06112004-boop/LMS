import React from 'react';
import { useSelector } from 'react-redux';
import { useLocation, NavLink } from 'react-router-dom';
import type { RootState } from '../../store';
import { 
  LayoutGrid, BookOpen, Video, Award, 
  Terminal, MessageSquare, Film, Radio, FileCheck, Briefcase
} from 'lucide-react';

export const StudentVerticalDock: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const location = useLocation();

  const isLiveRoute = location.pathname.startsWith('/live-student') || location.pathname.startsWith('/live');
  const studentType = (user as any)?.student_type || (user as any)?.student_profile?.student_type;

  const isStudentLive = 
    studentType === 'LIVE_CLASS' || 
    studentType === 'LIVE' || 
    localStorage.getItem('studentLiveMode') === 'true' ||
    isLiveRoute;

  const navItems = isStudentLive
    ? [
        { label: 'Dashboard', path: '/live-student', exact: true, icon: LayoutGrid },
        { label: 'Recorded Sessions', path: '/live-student/courses', icon: Film },
        { label: 'Live Classes', path: '/live-student/meetings', icon: Video },
        { label: 'Assignments', path: '/live-student/assignments', icon: FileCheck },
        { label: 'Projects & Internship', path: '/live-student/projects', icon: Briefcase },
        { label: 'Playground', path: '/live-student/sandbox', icon: Terminal },
        { label: 'Discussions & Q&A', path: '/live-student/forum', icon: MessageSquare },
      ]
    : [
        { label: 'Dashboard', path: '/student', exact: true, icon: LayoutGrid },
        { label: 'My Courses', path: '/student/courses', icon: BookOpen },
        { label: 'Doubt Clearing Sessions', path: '/student/meetings', icon: Video },
        { label: 'Projects & Internship', path: '/student/projects', icon: Briefcase },
        { label: 'Certificates', path: '/student/certificates', icon: Award },
        { label: 'Playground', path: '/student/sandbox', icon: Terminal },
        { label: 'Community', path: '/student/forum', icon: MessageSquare },
      ];

  return (
    <aside 
      className="fixed bottom-2.5 sm:bottom-auto inset-x-2 sm:inset-x-auto sm:left-4 lg:left-6 sm:top-1/2 sm:-translate-y-1/2 max-w-[calc(100vw-1rem)] sm:max-w-none mx-auto sm:mx-0 left-0 right-0 sm:right-auto shrink-0 select-none z-40 pb-[env(safe-area-inset-bottom,0px)] transition-all duration-300"
      aria-label="Student Navigation Dock"
    >
      <nav 
        className="flex flex-row sm:flex-col justify-around sm:justify-center items-center gap-1 sm:gap-4.5 p-1.5 sm:p-2.5 py-1.5 sm:py-5 backdrop-blur-2xl rounded-2xl sm:rounded-3xl transition-all bg-white/95 sm:bg-white/90 border border-white/95 shadow-[0_12px_36px_rgba(20,60,140,0.12)] overflow-x-auto sm:overflow-visible [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? location.pathname === item.path
            : location.pathname.startsWith(item.path);

          return (
            <div key={item.path} className="relative group flex flex-col items-center justify-center shrink-0 z-10 hover:z-50">
              <NavLink
                to={item.path}
                title={item.label}
                className={`relative w-8.5 h-8.5 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl sm:rounded-2xl transition-all duration-200 cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-blue-600/12 text-[#0052FF] border border-blue-500/25 shadow-xs scale-105'
                    : 'text-slate-500 hover:text-[#0052FF] hover:bg-blue-50/70 active:scale-95 border border-transparent'
                }`}
                aria-label={item.label}
              >
                <Icon className="w-4.5 h-4.5 sm:w-5 sm:h-5" strokeWidth={isActive ? 2.4 : 1.7} />
              </NavLink>

              {/* Active Indicator (Mobile: bottom glowing pill, Desktop: left glowing bar) */}
              {isActive && (
                <span 
                  className="absolute -bottom-0.5 sm:bottom-auto sm:-left-2 sm:top-1/2 sm:-translate-y-1/2 transition-all w-3.5 h-1 sm:w-1 sm:h-5 rounded-full bg-gradient-to-r sm:bg-gradient-to-b from-[#0052FF] to-blue-400 shadow-[0_0_8px_rgba(0,82,255,0.6)]" 
                />
              )}

              {/* Right-Floating Tooltip on Hover (Desktop Only) */}
              <div 
                className="hidden sm:flex absolute left-full ml-3.5 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-slate-900/95 backdrop-blur-md text-white text-xs font-bold rounded-xl shadow-[0_8px_24px_-4px_rgba(15,23,42,0.35)] border border-white/10 pointer-events-none opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 whitespace-nowrap z-50 items-center gap-1.5"
              >
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive ? 'bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.8)]' : 'bg-slate-400'}`} />
                <span className="tracking-tight">{item.label}</span>
                {/* Arrow pointing left to the icon */}
                <div className="absolute right-full top-1/2 -translate-y-1/2 border-solid border-r-slate-900/95 border-r-[6px] border-y-transparent border-y-[5px] border-l-0" />
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
};

export default StudentVerticalDock;

