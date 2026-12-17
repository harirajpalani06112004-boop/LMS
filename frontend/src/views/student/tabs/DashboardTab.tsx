import React from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../../../services/api';
import {
  Trophy, BookOpen, CheckCircle2, Award,
  Play, Radio, Calendar, MessageSquare,
  ChevronRight, Zap, ExternalLink, TrendingUp,
  Flame, Sparkles, UserCheck, Layers, FileCheck,
  Video, Film, Clock, ArrowRight, ShieldCheck,
  Target
} from 'lucide-react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { formatDisplayDate, formatDisplayDateTime } from '../../../utils/dateTimeUtils';

interface MentorInfo {
  id: number;
  name: string;
  email: string;
  domain: string;
}

interface DashboardStats {
  assigned_courses_count: number;
  upcoming_live_classes: number;
  assignments_submitted: number;
  assignments_graded: number;
  certificates_count: number;
  mentee_queries_count?: number;
  mentor_info?: MentorInfo | null;
  student_domain?: string | null;
  access_start_date?: string | null;
  access_end_date?: string | null;
  days_remaining?: number | null;
  course_duration?: number | null;
}

interface CourseItem {
  id: number;
  title: string;
  category_name?: string;
  description?: string;
  progress?: number;
  progress_percentage?: number;
  thumbnail?: string;
  total_lessons?: number;
  completed_lessons?: number;
  created_at?: string;
}

interface DashboardTabProps {
  onNavigate: (tab: string) => void;
  onOpenCourse: (courseId: number) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({ onNavigate, onOpenCourse }) => {
  const location = useLocation();
  const { user, accessToken } = useSelector((state: RootState) => state.auth);

  // Strict Track Separation: Course Student stays Course Student, Live Student stays Live Student
  const isLiveRoute = location.pathname.startsWith('/live-student') || location.pathname.startsWith('/live');
  const studentType = (user as any)?.student_type || (user as any)?.student_profile?.student_type;

  const liveMode = 
    studentType === 'LIVE' || 
    studentType === 'LIVE_CLASS' || 
    Boolean((user as any)?.enrolled_categories?.length) ||
    Boolean((user as any)?.student_profile?.enrolled_categories?.length) ||
    localStorage.getItem('studentLiveMode') === 'true' ||
    isLiveRoute;

  /* ─── Real Queries from Database with Auto-Refetch (Real-time updates) ─── */
  const { data: stats } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats', liveMode],
    enabled: Boolean(accessToken && user),
    refetchInterval: 30000,
    queryFn: async () => {
      const res = await api.get(`analytics/dashboard/?live_mode=${liveMode}`);
      return res.data;
    },
  });

  const { data: achievements } = useQuery<{ streak: number }>({
    queryKey: ['user-achievements', liveMode],
    enabled: Boolean(accessToken && user),
    refetchInterval: 60000,
    queryFn: async () => {
      const res = await api.get('users/profile/achievements/');
      return res.data;
    },
  });

  // Recorded Sessions in Live Mode / Courses in Course Mode
  const { data: courses = [] } = useQuery<CourseItem[]>({
    queryKey: ['enrolled-courses-preview', liveMode],
    enabled: Boolean(accessToken && user),
    refetchInterval: 60000,
    queryFn: async () => {
      const res = await api.get(`courses/list/?live_mode=${liveMode}`);
      return res.data;
    },
  });

  // Live Meetings
  const { data: meetSessions = [] } = useQuery<any[]>({
    queryKey: ['student-meet-sessions-preview', liveMode ? 'LIVE' : 'COURSE'],
    enabled: Boolean(accessToken && user),
    refetchInterval: 30000,
    queryFn: async () => {
      const res = await api.get('meet/student/meetings/', {
        params: { mode: liveMode ? 'LIVE' : 'COURSE' }
      });
      return res.data;
    },
  });

  // Live Assignments (only in Live Mode)
  const { data: liveAssignments = [] } = useQuery<any[]>({
    queryKey: ['student-live-assignments', liveMode],
    enabled: Boolean(accessToken && user && liveMode),
    refetchInterval: 30000,
    queryFn: async () => {
      const res = await api.get('assignments/?is_live=true');
      return res.data;
    },
  });

  /* ─── Derived Real Values ─── */
  const studentName = (user?.first_name || user?.last_name)
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
    : user?.name || user?.email?.split('@')?.[0] || 'Student';

  const streakDays = achievements?.streak || 1;
  const enrolledCount = courses.length;
  const completedLessonsTotal = courses.reduce((sum, c) => sum + (c.completed_lessons || 0), 0);
  const totalLessonsTotal = courses.reduce((sum, c) => sum + (c.total_lessons || 0), 0);
  const certificatesCount = stats?.certificates_count || 0;

  // Real upcoming / active meet session
  const activeMeet = meetSessions.find((m: any) => m.is_live) ||
                     meetSessions.find((m: any) => m.is_upcoming) ||
                     meetSessions[0];

  const assignedMentor = stats?.mentor_info;
  const studentDomain = stats?.student_domain || assignedMentor?.domain || 'Live Mentoring';
  const accessStartDate = stats?.access_start_date ?? (user as any)?.start_date ?? null;
  const accessEndDate = stats?.access_end_date ?? (user as any)?.end_date ?? null;
  const accessDaysLeft = stats?.days_remaining ?? (user as any)?.days_remaining ?? null;

  /* ─── Last Watched Progress for Instant Resume Playback ─── */
  const [lastWatched, setLastWatched] = React.useState<{
    course_id: number;
    course_title: string;
    lesson_id: number;
    lesson_title: string;
    current_time: number;
    duration: number;
    completed?: boolean;
    updated_at?: number;
  } | null>(null);

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem('hadescore_last_watched');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.course_id && parsed.lesson_title) {
          setLastWatched(parsed);
        }
      }
    } catch {}
  }, []);

  const formatPlaybackTime = (seconds: number) => {
    if (!seconds || isNaN(seconds) || seconds <= 0) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  /* ═══════════════════════════════════════════════════════════════════
     LIVE MODE DASHBOARD: DEDICATED MENTORING COMMAND CENTER
  ═══════════════════════════════════════════════════════════════════ */
  if (liveMode) {
    return (
      <div className="w-full space-y-4 select-none text-slate-800 animate-fade-in pb-8">

        {/* ── TOP GREETING BAR WITH DOMAIN BADGE ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0052FF] border border-blue-200/80 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF] animate-pulse" />
                Live Mentoring Track
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                <Layers size={10} />
                {studentDomain}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
              Welcome back, {studentName}
            </h1>
            <p className="text-slate-500 text-xs font-medium">
              Real-time interactive live sessions, mentor recorded playbacks, coursework, and 1:1 guidance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(accessStartDate || accessEndDate) && (
              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border shadow-2xs text-xs font-bold ${
                accessDaysLeft !== null && accessDaysLeft <= 7
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-white/90 backdrop-blur-xl border-white/95 text-slate-700'
              }`}>
                <Calendar size={12} className="text-[#0052FF]" />
                <span>
                  {accessStartDate ? formatDisplayDate(accessStartDate) : 'Joined'} →{' '}
                  {accessEndDate ? formatDisplayDate(accessEndDate) : 'Open'}
                </span>
                {accessDaysLeft !== null && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-50 text-[#0052FF] font-extrabold">
                    {accessDaysLeft}d left
                  </span>
                )}
              </div>
            )}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xl border border-white/95 shadow-2xs text-xs font-semibold text-slate-700">
              <Sparkles size={13} className="text-[#0052FF]" />
              <span>Interactive Cohort Learning</span>
            </div>
          </div>
        </div>

        {/* ── "RESUME LEARNING" INSTANT PLAY HERO BANNER (Live Mode) ── */}
        {lastWatched && (
          <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-[#0048D8] via-[#0256EB] to-[#0052FF] text-white border border-blue-400/30 shadow-[0_12px_28px_rgba(0,82,255,0.15)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fade-in relative overflow-hidden group">
            <div className="flex items-center gap-4 min-w-0 z-10">
              <div className="w-12 h-12 rounded-2xl bg-white text-[#0052FF] flex items-center justify-center font-black shadow-lg shadow-black/10 shrink-0 group-hover:scale-105 transition-transform">
                <Play size={20} className="fill-[#0052FF] ml-0.5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/20 text-white border border-white/30 flex items-center gap-1">
                    <Clock size={10} />
                    Continue Recorded Session
                  </span>
                  <span className="text-[11px] font-medium text-blue-100 truncate">
                    {lastWatched.course_title}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-white tracking-tight truncate max-w-md sm:max-w-xl">
                  {lastWatched.lesson_title}
                </h3>
                <div className="flex items-center gap-2 text-xs text-blue-100 font-mono">
                  <span className="flex items-center gap-1"><Clock size={11} className="text-blue-200 shrink-0" /> {formatPlaybackTime(lastWatched.current_time)} / {formatPlaybackTime(lastWatched.duration)}</span>
                  <span className="text-blue-200/60">•</span>
                  <span className="text-white font-sans font-bold">
                    {Math.min(100, Math.round((lastWatched.current_time / (lastWatched.duration || 1)) * 100))}% Watched
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => onOpenCourse(lastWatched.course_id)}
              className="w-full md:w-auto px-5 py-2.5 rounded-2xl bg-white hover:bg-blue-50 text-[#0052FF] font-black text-xs shadow-md shadow-blue-900/20 flex items-center justify-center gap-2 transition-all hover:scale-102 active:scale-98 cursor-pointer shrink-0 z-10"
            >
              <Play size={14} className="fill-[#0052FF]" />
              <span>Resume Video</span>
              <ArrowRight size={13} />
            </button>
          </div>
        )}

        {/* ── ASSIGNED MENTOR SPOTLIGHT HERO BANNER ── */}
        <div className="rounded-3xl p-5 sm:p-6 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.05)] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0048D8] to-[#0052FF] text-white flex items-center justify-center font-black text-lg shadow-md shadow-blue-500/25 shrink-0">
              {assignedMentor?.name
                ? assignedMentor.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()
                : 'ME'}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-[#0052FF] border border-blue-200/80 flex items-center gap-1">
                  <UserCheck size={11} />
                  Your Assigned Mentor
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Active 1:1 Mentorship
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                {assignedMentor?.name || 'Hariraj P'}
              </h2>
              <p className="text-slate-500 text-xs">
                {assignedMentor?.domain || studentDomain} Specialist • 1:1 Guidance & Doubt Clearing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto">
            <button
              onClick={() => onNavigate('forum')}
              className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-white hover:bg-blue-50/50 border border-slate-200/80 text-slate-800 font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-2xs hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              <MessageSquare size={13} className="text-[#0052FF]" />
              <span>Ask Mentor in Q&A</span>
            </button>

            {activeMeet && (
              <a
                href={`/meet/room/${activeMeet.secure_room_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-[#0052FF] hover:bg-blue-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-blue-500/20 hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
              >
                <Video size={13} />
                <span>Join Live Room</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>

        {/* ── 4 UNIFIED GLASS STAT CARDS (Live Mode Specific) ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
          
          {/* Card 1: Assigned Mentor */}
          <div className="rounded-xl sm:rounded-2xl p-3 sm:p-4 bg-white/95 backdrop-blur-xl border border-purple-100/80 shadow-[0_4px_20px_-2px_rgba(147,51,234,0.08)] flex items-center justify-between transition-all hover:scale-[1.02] hover:shadow-md group relative overflow-hidden">
            <div className="z-10 min-w-0">
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-purple-600 block mb-0.5 truncate">Dedicated Mentor</span>
              <div className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
                1 <span className="text-[11px] sm:text-xs font-bold text-slate-400">Mentor</span>
              </div>
            </div>
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-500/25 shrink-0 z-10">
              <UserCheck className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            </div>
            <UserCheck size={54} className="absolute -bottom-3 -right-2 text-purple-500/10 pointer-events-none group-hover:scale-110 transition-transform" />
          </div>

          {/* Card 2: Live Classes */}
          <div 
            onClick={() => onNavigate('meetings')}
            className="rounded-xl sm:rounded-2xl p-3 sm:p-4 bg-white/95 backdrop-blur-xl border border-blue-100/80 shadow-[0_4px_20px_-2px_rgba(20,60,140,0.08)] flex items-center justify-between transition-all hover:scale-[1.02] hover:shadow-md group relative overflow-hidden cursor-pointer"
          >
            <div className="z-10 min-w-0">
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-[#0052FF] block mb-0.5 truncate">Live Classes</span>
              <div className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
                {meetSessions.length || (stats?.upcoming_live_classes ?? 0)} <span className="text-[11px] sm:text-xs font-bold text-slate-400">Scheduled</span>
              </div>
            </div>
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0 z-10">
              <Video className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            </div>
            <Video size={54} className="absolute -bottom-3 -right-2 text-blue-500/10 pointer-events-none group-hover:scale-110 transition-transform" />
          </div>

          {/* Card 3: Mentor Recorded Sessions */}
          <div 
            onClick={() => onNavigate('courses')}
            className="rounded-xl sm:rounded-2xl p-3 sm:p-4 bg-white/95 backdrop-blur-xl border border-emerald-100/80 shadow-[0_4px_20px_-2px_rgba(16,185,129,0.08)] flex items-center justify-between transition-all hover:scale-[1.02] hover:shadow-md group relative overflow-hidden cursor-pointer"
          >
            <div className="z-10 min-w-0">
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-emerald-600 block mb-0.5 truncate">Recorded Sessions</span>
              <div className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
                {courses.length} <span className="text-[11px] sm:text-xs font-bold text-slate-400">Playbacks</span>
              </div>
            </div>
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0 z-10">
              <Film className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            </div>
            <Film size={54} className="absolute -bottom-3 -right-2 text-emerald-500/10 pointer-events-none group-hover:scale-110 transition-transform" />
          </div>

          {/* Card 4: Mentor Tasks & Submissions */}
          <div 
            onClick={() => onNavigate('assignments')}
            className="rounded-xl sm:rounded-2xl p-3 sm:p-4 bg-white/95 backdrop-blur-xl border border-amber-100/80 shadow-[0_4px_20px_-2px_rgba(245,158,11,0.08)] flex items-center justify-between transition-all hover:scale-[1.02] hover:shadow-md group relative overflow-hidden cursor-pointer"
          >
            <div className="z-10 min-w-0">
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-600 block mb-0.5 truncate">Assignments</span>
              <div className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
                {stats?.assignments_submitted ?? 0} <span className="text-[11px] sm:text-xs font-bold text-slate-400">Submitted</span>
              </div>
            </div>
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0 z-10">
              <FileCheck className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            </div>
            <FileCheck size={54} className="absolute -bottom-3 -right-2 text-amber-500/10 pointer-events-none group-hover:scale-110 transition-transform" />
          </div>

        </div>

        {/* ── ROW 2: ACTIVE LIVE CLASS CARD + RECENT ASSIGNMENTS ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          
          {/* Active / Scheduled Live Class Hero */}
          <div className="lg:col-span-8 rounded-3xl p-5 sm:p-6 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.05)] flex flex-col justify-between space-y-4">
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200/60 flex items-center justify-center text-[#0052FF]">
                    <Radio size={14} className="text-[#0052FF] animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Live Class Schedule</h3>
                    <span className="text-[10px] text-slate-500 font-medium">1:1 & Cohort Interactive Sessions</span>
                  </div>
                </div>

                {activeMeet?.is_live && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#0052FF] text-xs font-extrabold shadow-2xs border border-blue-200">
                    <span className="w-2 h-2 rounded-full bg-[#0052FF] animate-ping" />
                    LIVE SESSION IN PROGRESS
                  </span>
                )}
              </div>

              {activeMeet ? (
                <div className="p-4 rounded-2xl bg-blue-50/40 border border-blue-100/80 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#0052FF] block mb-0.5">
                        {activeMeet.is_live ? 'Currently Active' : 'Upcoming Next Session'}
                      </span>
                      <h4 className="text-base sm:text-lg font-black text-slate-900">
                        {activeMeet.title || 'Interactive Live Mentorship Room'}
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-[#0052FF] border border-blue-200 shrink-0">
                      Host: {activeMeet.host_name || assignedMentor?.name || 'Mentor'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2">
                    {activeMeet.description || 'Join this live session to review project checkpoints, solve doubts in real-time, and get direct mentor feedback.'}
                  </p>

                  <div className="flex items-center gap-3 text-xs text-slate-500 font-medium pt-1 border-t border-blue-100/80">
                    <span className="flex items-center gap-1.5">
                      <Clock size={12} className="text-slate-400" />
                      {activeMeet.scheduled_start_at ? formatDisplayDateTime(activeMeet.scheduled_start_at) : 'Scheduled for today'}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-emerald-600 font-bold">
                      <ShieldCheck size={12} />
                      Target Mentee Room
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-slate-50/50 border border-slate-200/60 text-center space-y-2">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#0052FF] flex items-center justify-center mx-auto border border-blue-100">
                    <Video size={18} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">No active live class right now</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Your assigned mentor ({assignedMentor?.name || 'Mentor'}) will host your next interactive session. Check the schedule or request a session.
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
              {activeMeet?.is_live ? (
                <a
                  href={`/meet/room/${activeMeet.secure_room_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 rounded-xl bg-[#0052FF] hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Video size={13} />
                  <span>Join Live Class Now</span>
                  <ExternalLink size={12} />
                </a>
              ) : (
                <button
                  onClick={() => onNavigate('meetings')}
                  className="px-5 py-2.5 rounded-xl bg-[#0052FF] hover:bg-blue-700 text-white font-bold text-xs shadow-sm shadow-blue-500/20 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Video size={13} />
                  <span>View Full Live Class Schedule</span>
                </button>
              )}

              <button
                onClick={() => onNavigate('forum')}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-blue-50/50 border border-slate-200/80 text-slate-800 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <span>Doubt Questions Forum</span>
                <ChevronRight size={13} />
              </button>
            </div>

          </div>

          {/* Active Tasks & Submissions (4 cols) */}
          <div className="lg:col-span-4 rounded-3xl p-5 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.05)] flex flex-col justify-between space-y-3">
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/60 flex items-center justify-center text-amber-700">
                    <FileCheck size={14} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Mentor Tasks</h3>
                    <span className="text-[10px] text-slate-500 font-medium">Assigned by Mentor</span>
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('assignments')}
                  className="text-[10px] font-bold text-[#0052FF] hover:underline cursor-pointer"
                >
                  View All ›
                </button>
              </div>

              {/* Task list preview */}
              <div className="space-y-2">
                {liveAssignments.slice(0, 3).map((a: any) => (
                  <div
                    key={a.id}
                    onClick={() => onNavigate('assignments')}
                    className="p-3 rounded-2xl bg-slate-50/80 hover:bg-blue-50/40 border border-slate-200/60 hover:border-blue-200 transition-all cursor-pointer space-y-1"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <h5 className="font-bold text-xs text-slate-900 truncate">{a.title}</h5>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                        a.my_submission
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-blue-50 text-[#0052FF] border border-blue-200'
                      }`}>
                        {a.my_submission ? 'Submitted' : 'Pending'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px] text-slate-500">
                      <span>Max Score: {a.max_score || 100}</span>
                      <span>{a.due_date ? `Due ${new Date(a.due_date).toLocaleDateString()}` : 'Open Deadline'}</span>
                    </div>
                  </div>
                ))}

                {liveAssignments.length === 0 && (
                  <div className="p-4 rounded-xl bg-slate-50/50 border border-slate-200/60 text-center space-y-1">
                    <CheckCircle2 size={16} className="text-emerald-600 mx-auto" />
                    <p className="text-xs font-bold text-slate-800">All tasks completed</p>
                    <p className="text-[10px] text-slate-500">Your mentor will assign tasks following live sessions.</p>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={() => onNavigate('assignments')}
              className="w-full py-2.5 rounded-xl bg-[#0052FF] hover:bg-blue-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-blue-500/20"
            >
              <span>Submit Assignment</span>
              <ArrowRight size={13} />
            </button>

          </div>

        </div>

      </div>
    );
  }

  /* ═══════════════════════════════════════════════════════════════════
     COURSE MODE DASHBOARD: CLEAN EDITORIAL SELF-PACED ACADEMY
  ═══════════════════════════════════════════════════════════════════ */
  const primaryCourse = courses && courses.length > 0 ? courses[0] : null;
  const primaryProgress = primaryCourse ? Math.round(Number(primaryCourse.progress_percentage || primaryCourse.progress || 0)) : 0;
  const [thumbError, setThumbError] = React.useState(false);

  // Robust URL formatter for course thumbnail/banner: handles absolute, relative, or raw upload paths
  const courseThumb = React.useMemo(() => {
    const raw = primaryCourse?.thumbnail || (primaryCourse as any)?.banner;
    if (!raw) return null;
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) {
      return raw;
    }
    if (raw.startsWith('/')) {
      return raw;
    }
    return `/${raw}`;
  }, [primaryCourse]);

  React.useEffect(() => {
    setThumbError(false);
  }, [primaryCourse?.id, primaryCourse?.thumbnail, (primaryCourse as any)?.banner]);

  return (
    <div className="w-full space-y-4 select-none text-slate-800 animate-fade-in pb-8">

      {/* ── TOP GREETING BAR ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
            Welcome back, {studentName}
          </h1>
          <p className="text-slate-500 text-xs font-medium">
            Track your course progress, upcoming milestones, and verified credentials.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(accessStartDate || accessEndDate) && (
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border shadow-2xs text-xs font-bold ${
              accessDaysLeft !== null && accessDaysLeft <= 7
                ? 'bg-amber-50 border-amber-200 text-amber-700'
                : 'bg-white/90 backdrop-blur-xl border-white/95 text-slate-700'
            }`}>
              <Calendar size={12} className="text-[#0052FF] shrink-0" />
              <span>
                {accessStartDate ? formatDisplayDate(accessStartDate) : 'Joined'} →{' '}
                {accessEndDate ? formatDisplayDate(accessEndDate) : 'Open'}
              </span>
              {accessDaysLeft !== null && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-50 text-[#0052FF] font-extrabold">
                  {accessDaysLeft}d left
                </span>
              )}
            </div>
          )}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xl border border-white/95 shadow-2xs text-xs font-semibold text-slate-700">
            <Sparkles size={13} className="text-[#0052FF] shrink-0" />
            <span>Keep your momentum high</span>
          </div>
        </div>
      </div>

      {/* ── 4 VIBRANT STAT CARDS (Purple, Blue, Emerald, Amber) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
        
        {/* Card 1: Streak (Purple) */}
        <div className="rounded-xl sm:rounded-2xl p-3 sm:p-4 bg-white/95 backdrop-blur-xl border border-purple-100/80 shadow-[0_4px_20px_-2px_rgba(147,51,234,0.08)] flex items-center justify-between transition-all hover:scale-[1.02] hover:shadow-md group relative overflow-hidden">
          <div className="z-10 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-purple-600 block mb-0.5 truncate">Streak</span>
            <div className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
              {streakDays} <span className="text-[11px] sm:text-xs font-bold text-slate-400">Days</span>
            </div>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-500/25 shrink-0 z-10">
            <Flame className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </div>
          <Flame size={54} className="absolute -bottom-3 -right-2 text-purple-500/10 pointer-events-none group-hover:scale-110 transition-transform" />
        </div>

        {/* Card 2: Enrolled Courses (Royal Blue) */}
        <div className="rounded-xl sm:rounded-2xl p-3 sm:p-4 bg-white/95 backdrop-blur-xl border border-blue-100/80 shadow-[0_4px_20px_-2px_rgba(0,82,255,0.08)] flex items-center justify-between transition-all hover:scale-[1.02] hover:shadow-md group relative overflow-hidden">
          <div className="z-10 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-[#0052FF] block mb-0.5 truncate">Courses</span>
            <div className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
              {enrolledCount} <span className="text-[11px] sm:text-xs font-bold text-slate-400">Enrolled</span>
            </div>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#0052FF] to-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0 z-10">
            <BookOpen className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </div>
          <BookOpen size={54} className="absolute -bottom-3 -right-2 text-[#0052FF]/10 pointer-events-none group-hover:scale-110 transition-transform" />
        </div>

        {/* Card 3: Lessons Completed (Emerald) */}
        <div className="rounded-xl sm:rounded-2xl p-3 sm:p-4 bg-white/95 backdrop-blur-xl border border-emerald-100/80 shadow-[0_4px_20px_-2px_rgba(16,185,129,0.08)] flex items-center justify-between transition-all hover:scale-[1.02] hover:shadow-md group relative overflow-hidden">
          <div className="z-10 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-emerald-600 block mb-0.5 truncate">Lessons</span>
            <div className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
              {completedLessonsTotal}/{totalLessonsTotal || (completedLessonsTotal > 0 ? completedLessonsTotal : 0)}
            </div>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0 z-10">
            <Play className="w-4 h-4 sm:w-4.5 sm:h-4.5 fill-white ml-0.5" />
          </div>
          <Play size={54} className="absolute -bottom-3 -right-2 text-emerald-500/10 pointer-events-none group-hover:scale-110 transition-transform" />
        </div>

        {/* Card 4: Certificates (Amber) */}
        <div className="rounded-xl sm:rounded-2xl p-3 sm:p-4 bg-white/95 backdrop-blur-xl border border-amber-100/80 shadow-[0_4px_20px_-2px_rgba(245,158,11,0.08)] flex items-center justify-between transition-all hover:scale-[1.02] hover:shadow-md group relative overflow-hidden">
          <div className="z-10 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-600 block mb-0.5 truncate">Certificates</span>
            <div className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
              {certificatesCount} <span className="text-[11px] sm:text-xs font-bold text-slate-400">Earned</span>
            </div>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0 z-10">
            <Award className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </div>
          <Award size={54} className="absolute -bottom-3 -right-2 text-amber-500/10 pointer-events-none group-hover:scale-110 transition-transform" />
        </div>

      </div>

      {/* ── ROW 2: PRIMARY SPOTLIGHT (8 cols) + DAILY GOAL & COMPASS (4 cols) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        
        {/* Spotlight Active Learning Course (8 cols) */}
        <div className="lg:col-span-8 rounded-3xl p-5 sm:p-6 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.05)] flex flex-col justify-between">
          
          <div className="space-y-3.5">
            {/* Top Bar: Active Learning Track tag & Progress % */}
            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0052FF] border border-blue-200/80 flex items-center gap-1.5">
                <BookOpen size={11} />
                <span>Active Learning Track</span>
              </span>

              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ${
                primaryProgress === 100
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                  : 'bg-blue-50 text-[#0052FF] border border-blue-200/80'
              }`}>
                {primaryProgress === 100 ? '✓ 100% Completed' : `${primaryProgress}% Progress`}
              </span>
            </div>

            {primaryCourse ? (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                {/* Widescreen Responsive Thumbnail Banner (Adaptive for 16:9, square, banner, or logo) */}
                <div className="sm:col-span-5 relative w-full aspect-[16/10] sm:aspect-auto sm:h-36 rounded-2xl overflow-hidden bg-slate-950 border border-slate-200/80 shadow-xs group/thumb flex items-center justify-center shrink-0">
                  {courseThumb && !thumbError ? (
                    <>
                      {/* Ambient background reflection to soften borders and handle non-standard aspect ratios */}
                      <img
                        src={courseThumb}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover blur-xl opacity-40 scale-125 pointer-events-none"
                      />
                      {/* Main image with object-cover and subtle scale on hover */}
                      <img
                        src={courseThumb}
                        alt={primaryCourse.title}
                        className="relative z-10 w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-500"
                        onError={() => setThumbError(true)}
                      />
                      {/* Dark Vignette Overlay for crisp contrast */}
                      <div className="absolute inset-0 z-20 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent pointer-events-none" />
                    </>
                  ) : (
                    /* Fallback: Royal Electric Blue High-End Cover */
                    <div className="relative w-full h-full bg-gradient-to-br from-[#0048D8] via-[#0256EB] to-[#0052FF] flex flex-col items-center justify-center p-3 text-white">
                      <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center mb-1.5 shadow-inner">
                        <BookOpen size={20} className="text-white" />
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-blue-100/90 text-center line-clamp-1">
                        {primaryCourse.category_name || 'Course Track'}
                      </span>
                    </div>
                  )}

                  {/* Category Pill Overlay */}
                  <div className="absolute top-2 left-2 z-30">
                    <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-900/80 backdrop-blur-md text-white border border-white/20 shadow-xs">
                      {primaryCourse.category_name || 'Academic Track'}
                    </span>
                  </div>

                  {/* Quick-play indicator badge */}
                  <div className="absolute bottom-2 left-2 z-30 flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-white text-[10px] font-bold">
                    <Play size={9} className="fill-white" />
                    <span>Active Session</span>
                  </div>
                </div>

                {/* Right Details Column: Title, Up Next/Description, Progress Bar */}
                <div className="sm:col-span-7 flex flex-col justify-between space-y-2.5 min-w-0">
                  <div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-snug line-clamp-1 group-hover:text-[#0052FF] transition-colors">
                      {primaryCourse.title}
                    </h2>
                    <p className="text-slate-500 text-xs line-clamp-2 leading-relaxed mt-0.5 font-normal">
                      {primaryCourse.description || 'Watch HD module video lessons, solve checkpoints, and complete module assignments.'}
                    </p>
                  </div>

                  {/* Up Next Cardlet if last watched lesson is available */}
                  {lastWatched ? (
                    <div className="px-3 py-1.5 rounded-xl bg-blue-50/70 border border-blue-100/80 flex items-center gap-2">
                      <div className="w-5 h-5 rounded-md bg-[#0052FF] text-white flex items-center justify-center shrink-0">
                        <Play size={9} className="fill-white ml-0.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-[#0052FF] block leading-none">Up Next</span>
                        <span className="text-xs font-bold text-slate-800 truncate block mt-0.5">{lastWatched.lesson_title}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium">
                      <span className="flex items-center gap-1">
                        <Clock size={12} className="text-slate-400" />
                        <span>{primaryCourse.total_lessons || 1} Lessons</span>
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Sparkles size={12} className="text-blue-500" />
                        <span>Self-Paced Track</span>
                      </span>
                    </div>
                  )}

                  {/* Royal Electric Blue Progress Bar */}
                  <div className="space-y-1 pt-0.5">
                    <div className="w-full h-2 rounded-full bg-blue-100/60 overflow-hidden">
                      <div 
                        className="h-full bg-[#0052FF] rounded-full transition-all duration-700"
                        style={{ width: `${Math.min(100, Math.max(6, primaryProgress))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                      <span>{primaryCourse?.completed_lessons || 0} of {primaryCourse?.total_lessons || 1} lessons completed</span>
                      <span className="text-[#0052FF] font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF] animate-pulse" />
                        Auto-syncs real-time
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <h2 className="text-sm font-bold text-slate-700">No active course selected</h2>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-3 mt-3 border-t border-slate-100/80">
            {primaryCourse && (
              <button
                onClick={() => onOpenCourse(primaryCourse.id)}
                className="px-5 py-2.5 rounded-xl bg-[#0052FF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center gap-2 cursor-pointer"
              >
                <Play size={13} className="fill-white" />
                <span>Continue Learning</span>
              </button>
            )}

            <button
              onClick={() => onNavigate('courses')}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs hover:border-slate-300"
            >
              <span>View All Courses</span>
              <ChevronRight size={13} />
            </button>
          </div>

        </div>

        {/* Daily Goal & Milestones Card (4 cols) with Compass / Target Dart Graphic */}
        <div className="lg:col-span-4 rounded-3xl p-5 sm:p-6 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_10px_30px_-4px_rgba(20,60,140,0.05)] flex flex-col justify-between space-y-3">
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 shadow-2xs">
                <Flame size={16} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Daily Goal & Streak</h3>
                <span className="text-[10px] text-slate-400 font-medium">Daily Habit</span>
              </div>
            </div>
            <span className="text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
              <Flame size={11} className="text-orange-600" />
              <span>Day {streakDays}</span>
            </span>
          </div>

          {/* Compass / Bullseye Target with Dart Graphic */}
          <div className="flex justify-center py-1.5">
            <svg className="w-20 h-20 drop-shadow-md" viewBox="0 0 80 80" fill="none">
              {/* Outer compass ring */}
              <circle cx="40" cy="40" r="37" fill="#FEE2E2" stroke="#EF4444" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
              <circle cx="40" cy="40" r="29" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2.5" />
              <circle cx="40" cy="40" r="21" fill="#EF4444" />
              <circle cx="40" cy="40" r="13" fill="#FFFFFF" />
              <circle cx="40" cy="40" r="5" fill="#EF4444" />
              {/* Dart aiming at bullseye */}
              <path d="M58 22 L42 38" stroke="#1E40AF" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M54 20 L64 18 L62 28 Z" fill="#0052FF" />
              <path d="M60 16 L66 22" stroke="#F59E0B" strokeWidth="2" />
            </svg>
          </div>

          <div className="space-y-1 text-center sm:text-left">
            <p className="text-xs text-slate-900 font-bold leading-snug">
              Complete 1 lesson today to keep your streak burning!
            </p>
            <p className="text-[11px] text-slate-500 font-normal leading-relaxed">
              Daily habit creates mastery. Consistent learners graduate 3x faster with verified credentials.
            </p>
          </div>

          {/* Mini Milestone Badges */}
          <div className="pt-2 border-t border-slate-100">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">Earned Milestones</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80 shadow-2xs flex items-center gap-1">
                <Trophy size={11} className="text-amber-600" />
                <span>Early Bird</span>
              </span>
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80 shadow-2xs flex items-center gap-1">
                <Zap size={11} className="text-amber-600" />
                <span>Consistent</span>
              </span>
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80 shadow-2xs flex items-center gap-1">
                <Target size={11} className="text-amber-600" />
                <span>{primaryProgress}% Track</span>
              </span>
            </div>
          </div>

        </div>

      </div>

      {/* ── ROW 3: THREE COHESIVE CARDS (Wave Graph, Doubt Sessions, Community) ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        
        {/* Card 1: Weekly Study Activity Wave Graph */}
        <div className="rounded-3xl p-5 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_10px_30px_-4px_rgba(20,60,140,0.05)] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0052FF]">
                <TrendingUp size={15} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Study Activity</h3>
                <span className="text-[10px] text-slate-400 font-medium">Weekly pace</span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0052FF] border border-blue-200/80 shadow-2xs">
              4.8 hrs this week
            </span>
          </div>

          <div className="relative py-1">
            <svg viewBox="0 0 320 85" className="w-full h-16 overflow-visible">
              <defs>
                <linearGradient id="royalBlueWaveGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0052FF" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#0052FF" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path 
                d="M 0 65 C 40 65, 60 25, 100 30 C 140 35, 160 65, 200 55 C 240 45, 270 15, 320 20 L 320 85 L 0 85 Z" 
                fill="url(#royalBlueWaveGradient)" 
              />
              <path 
                d="M 0 65 C 40 65, 60 25, 100 30 C 140 35, 160 65, 200 55 C 240 45, 270 15, 320 20" 
                fill="none" 
                stroke="#0052FF" 
                strokeWidth="2.5" 
                strokeLinecap="round" 
              />
              <circle cx="100" cy="30" r="3.5" fill="#0052FF" stroke="#ffffff" strokeWidth="2" />
              <circle cx="200" cy="55" r="3.5" fill="#0052FF" stroke="#ffffff" strokeWidth="2" />
              <circle cx="320" cy="20" r="3.5" fill="#0052FF" stroke="#ffffff" strokeWidth="2" />
            </svg>
            <div className="flex items-center justify-between text-[10px] font-medium text-slate-400 pt-1 border-t border-slate-100">
              <span className="font-bold text-slate-600">Mon</span>
              <span className="font-bold text-slate-600">Tue</span>
              <span className="font-bold text-[#0052FF]">Wed</span>
              <span className="font-bold text-[#0052FF]">Thu</span>
              <span className="font-bold text-[#0052FF]">Fri</span>
              <span className="font-bold text-emerald-600">Sat</span>
              <span className="font-bold text-slate-600">Sun</span>
            </div>
          </div>
        </div>

        {/* Card 2: Hadescore Meet & Doubt Sessions */}
        <div className="rounded-3xl p-5 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_10px_30px_-4px_rgba(20,60,140,0.05)] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0052FF]">
                <Radio size={14} />
              </div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Hadescore Meet</h3>
            </div>
            <button
              onClick={() => onNavigate('meetings')}
              className="text-[10px] font-bold text-[#0052FF] hover:underline cursor-pointer"
            >
              All Meetings ›
            </button>
          </div>

          <div className="space-y-1">
            <span className="text-[9px] font-bold uppercase tracking-wider block text-slate-400">
              Live & Doubt Hub
            </span>
            <h4 className="text-sm font-bold text-slate-900 truncate">
              {activeMeet ? activeMeet.title : 'Doubt Clearing & Mentoring Sessions'}
            </h4>
            <p className="text-[10px] text-slate-500 flex items-center gap-1.5 font-normal">
              <Calendar size={11} className="text-slate-400" />
              <span>
                {activeMeet?.scheduled_start_at
                  ? formatDisplayDateTime(activeMeet.scheduled_start_at)
                  : 'Check upcoming doubt clearing schedule'}
              </span>
            </p>
          </div>

          <button
            onClick={() => onNavigate('meetings')}
            className="w-full py-2.5 rounded-full bg-[#0052FF] hover:bg-blue-600 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-blue-500/25 hover:scale-102 active:scale-98"
          >
            <span>View Meetings Portal</span>
            <ExternalLink size={12} />
          </button>
        </div>

        {/* Card 3: Student Discussion Forum */}
        <div className="rounded-3xl p-5 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_10px_30px_-4px_rgba(20,60,140,0.05)] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0052FF]">
                <MessageSquare size={14} />
              </div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Student Community</h3>
            </div>
            <button
              onClick={() => onNavigate('forum')}
              className="text-[10px] font-bold text-[#0052FF] hover:underline cursor-pointer"
            >
              Open ›
            </button>
          </div>

          <p className="text-[11px] text-slate-600 leading-snug font-normal line-clamp-2">
            Have doubts on course lessons, quizzes, or assignments? Ask questions and discuss solutions with peers & instructors.
          </p>

          <button
            onClick={() => onNavigate('forum')}
            className="w-full py-2.5 rounded-full bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs hover:scale-102 active:scale-98"
          >
            <MessageSquare size={13} className="text-slate-500" />
            <span>Ask a Question in Community</span>
          </button>
        </div>

      </div>

    </div>
  );
};

export default DashboardTab;
