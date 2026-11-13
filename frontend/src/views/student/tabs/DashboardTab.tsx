import React, { useState } from 'react';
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
import { formatDisplayDateTime } from '../../../utils/dateTimeUtils';
import { LiveReplayModal } from '../../../components/student/LiveReplayModal';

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
  const [selectedReplay, setSelectedReplay] = useState<CourseItem | null>(null);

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
    refetchInterval: 4000,
    queryFn: async () => {
      const res = await api.get(`analytics/dashboard/?live_mode=${liveMode}`);
      return res.data;
    },
  });

  const { data: achievements } = useQuery<{ streak: number }>({
    queryKey: ['user-achievements', liveMode],
    enabled: Boolean(accessToken && user),
    refetchInterval: 5000,
    queryFn: async () => {
      const res = await api.get('users/profile/achievements/');
      return res.data;
    },
  });

  // Recorded Sessions in Live Mode / Courses in Course Mode
  const { data: courses = [] } = useQuery<CourseItem[]>({
    queryKey: ['enrolled-courses-preview', liveMode],
    enabled: Boolean(accessToken && user),
    refetchInterval: 4000,
    queryFn: async () => {
      const res = await api.get(`courses/list/?live_mode=${liveMode}`);
      return res.data;
    },
  });

  // Live Meetings
  const { data: meetSessions = [] } = useQuery<any[]>({
    queryKey: ['student-meet-sessions-preview'],
    enabled: Boolean(accessToken && user),
    refetchInterval: 4000,
    queryFn: async () => {
      const res = await api.get('meet/student/meetings/');
      return res.data;
    },
  });

  // Live Assignments (only in Live Mode)
  const { data: liveAssignments = [] } = useQuery<any[]>({
    queryKey: ['student-live-assignments', liveMode],
    enabled: Boolean(accessToken && user && liveMode),
    refetchInterval: 5000,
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

  /* ═══════════════════════════════════════════════════════════════════
     LIVE MODE DASHBOARD: DEDICATED MENTORING COMMAND CENTER
  ═══════════════════════════════════════════════════════════════════ */
  if (liveMode) {
    return (
      <div className="w-full space-y-5 select-none text-stone-800 animate-fade-in pb-6">

        {/* ── TOP GREETING BAR WITH DOMAIN BADGE ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Mentoring Track
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-violet-500/10 text-violet-600 border border-violet-500/20 flex items-center gap-1">
                <Layers size={10} />
                {studentDomain}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-stone-900">
              Welcome back, {studentName}
            </h1>
            <p className="text-stone-600 text-xs font-medium">
              Real-time interactive live sessions, mentor recorded playbacks, coursework, and 1:1 guidance.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 backdrop-blur-xl border border-white/90 shadow-xs text-xs font-semibold text-stone-700">
            <Sparkles size={13} className="text-amber-600" />
            <span>Interactive Cohort Learning</span>
          </div>
        </div>

        {/* ── ASSIGNED MENTOR SPOTLIGHT HERO BANNER ── */}
        <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-white/90 via-violet-50/30 to-indigo-50/40 backdrop-blur-2xl border-[1.5px] border-white/95 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.08),inset_0_1px_1px_rgba(255,255,255,1)] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-violet-600 text-white flex items-center justify-center font-black text-lg shadow-md shadow-violet-500/20 shrink-0">
              {assignedMentor?.name
                ? assignedMentor.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()
                : 'ME'}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-200 flex items-center gap-1">
                  <UserCheck size={11} />
                  Your Assigned Mentor
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Active 1:1 Mentorship
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-stone-900 tracking-tight">
                {assignedMentor?.name || 'Hariraj P'}
              </h2>
              <p className="text-stone-600 text-xs">
                {assignedMentor?.domain || studentDomain} Specialist • 1:1 Guidance & Doubt Clearing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto">
            <button
              onClick={() => onNavigate('forum')}
              className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-2xs hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              <MessageSquare size={13} className="text-violet-600" />
              <span>Ask Mentor in Q&A</span>
            </button>

            {activeMeet && (
              <a
                href={`/meet/room/${activeMeet.secure_room_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
              >
                <Video size={13} />
                <span>Join Live Room</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>

        {/* ── 4 UNIFIED GLASS STAT CARDS (Live Mode Specific) ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          
          {/* Card 1: Assigned Mentor */}
          <div className="rounded-3xl p-4 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white transition-all group">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Dedicated Mentor</span>
              <div className="w-8 h-8 rounded-xl bg-violet-50 border border-violet-200/60 flex items-center justify-center text-violet-700">
                <UserCheck size={14} />
              </div>
            </div>
            <div className="text-2xl font-black text-stone-900 tracking-tight truncate">
              1 <span className="text-xs font-semibold text-stone-500">Mentor</span>
            </div>
          </div>

          {/* Card 2: Live Classes */}
          <div className="rounded-3xl p-4 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white transition-all group">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Live Classes</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-700">
                <Video size={14} />
              </div>
            </div>
            <div className="text-2xl font-black text-stone-900 tracking-tight">
              {meetSessions.length || (stats?.upcoming_live_classes ?? 0)} <span className="text-xs font-semibold text-stone-500">Scheduled</span>
            </div>
          </div>

          {/* Card 3: Mentor Recorded Sessions */}
          <div className="rounded-3xl p-4 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white transition-all group">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Recorded Sessions</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/60 flex items-center justify-center text-amber-700">
                <Film size={14} />
              </div>
            </div>
            <div className="text-2xl font-black text-stone-900 tracking-tight">
              {courses.length} <span className="text-xs font-semibold text-stone-500">Playbacks</span>
            </div>
          </div>

          {/* Card 4: Mentor Tasks & Submissions */}
          <div className="rounded-3xl p-4 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white transition-all group">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Assignments</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200/60 flex items-center justify-center text-blue-700">
                <FileCheck size={14} />
              </div>
            </div>
            <div className="text-2xl font-black text-stone-900 tracking-tight">
              {stats?.assignments_submitted ?? 0} <span className="text-xs font-semibold text-stone-500">Submitted</span>
            </div>
          </div>

        </div>

        {/* ── ROW 2: ACTIVE LIVE CLASS CARD + RECENT ASSIGNMENTS ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          
          {/* Active / Scheduled Live Class Hero */}
          <div className="lg:col-span-8 rounded-3xl p-5 sm:p-6 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] flex flex-col justify-between space-y-4">
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200/60 flex items-center justify-center text-rose-700">
                    <Radio size={14} className="text-rose-600 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wide">Live Class Schedule</h3>
                    <span className="text-[10px] text-stone-500 font-medium">1:1 & Cohort Interactive Sessions</span>
                  </div>
                </div>

                {activeMeet?.is_live && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
                    LIVE SESSION IN PROGRESS
                  </span>
                )}
              </div>

              {activeMeet ? (
                <div className="p-4 rounded-2xl bg-stone-50/80 border border-stone-200/60 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-0.5">
                        {activeMeet.is_live ? 'Currently Active' : 'Upcoming Next Session'}
                      </span>
                      <h4 className="text-base sm:text-lg font-black text-stone-900">
                        {activeMeet.title || 'Interactive Live Mentorship Room'}
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-200 shrink-0">
                      Host: {activeMeet.host_name || assignedMentor?.name || 'Mentor'}
                    </span>
                  </div>

                  <p className="text-xs text-stone-600 line-clamp-2">
                    {activeMeet.description || 'Join this live session to review project checkpoints, solve doubts in real-time, and get direct mentor feedback.'}
                  </p>

                  <div className="flex items-center gap-3 text-xs text-stone-500 font-medium pt-1 border-t border-stone-200/60">
                    <span className="flex items-center gap-1.5">
                      <Clock size={12} className="text-stone-400" />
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
                <div className="p-6 rounded-2xl bg-stone-50/50 border border-stone-200/60 text-center space-y-2">
                  <div className="w-10 h-10 rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center mx-auto">
                    <Video size={18} />
                  </div>
                  <h4 className="text-sm font-bold text-stone-800">No active live class right now</h4>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto">
                    Your assigned mentor ({assignedMentor?.name || 'Mentor'}) will host your next interactive session. Check the schedule or request a session.
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-100">
              {activeMeet?.is_live ? (
                <a
                  href={`/meet/room/${activeMeet.secure_room_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Video size={13} />
                  <span>Join Live Class Now</span>
                  <ExternalLink size={12} />
                </a>
              ) : (
                <button
                  onClick={() => onNavigate('meetings')}
                  className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-xs shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Video size={13} />
                  <span>View Full Live Class Schedule</span>
                </button>
              )}

              <button
                onClick={() => onNavigate('forum')}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <span>Doubt Questions Forum</span>
                <ChevronRight size={13} />
              </button>
            </div>

          </div>

          {/* Active Tasks & Submissions (4 cols) */}
          <div className="lg:col-span-4 rounded-3xl p-5 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] flex flex-col justify-between space-y-3">
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200/60 flex items-center justify-center text-blue-700">
                    <FileCheck size={14} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wide">Mentor Tasks</h3>
                    <span className="text-[10px] text-stone-500 font-medium">Assigned by Mentor</span>
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('assignments')}
                  className="text-[10px] font-bold text-violet-700 hover:underline cursor-pointer"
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
                    className="p-3 rounded-2xl bg-stone-50/80 hover:bg-violet-50/50 border border-stone-200/60 transition-all cursor-pointer space-y-1"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <h5 className="font-bold text-xs text-stone-900 truncate">{a.title}</h5>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                        a.my_submission
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {a.my_submission ? 'Submitted' : 'Pending'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px] text-stone-500">
                      <span>Max Score: {a.max_score || 100}</span>
                      <span>{a.due_date ? `Due ${new Date(a.due_date).toLocaleDateString()}` : 'Open Deadline'}</span>
                    </div>
                  </div>
                ))}

                {liveAssignments.length === 0 && (
                  <div className="p-4 rounded-xl bg-stone-50/50 border border-stone-200/60 text-center space-y-1">
                    <CheckCircle2 size={16} className="text-emerald-600 mx-auto" />
                    <p className="text-xs font-bold text-stone-800">All tasks completed</p>
                    <p className="text-[10px] text-stone-500">Your mentor will assign tasks following live sessions.</p>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={() => onNavigate('assignments')}
              className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <span>Submit Assignment</span>
              <ArrowRight size={13} />
            </button>

          </div>

        </div>

        {/* ── ROW 3: RECORDED SESSIONS PLAYBACKS FROM MENTOR ── */}
        <div className="rounded-3xl p-5 sm:p-6 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] space-y-4">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/60 flex items-center justify-center text-amber-700">
                <Film size={15} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wide">
                  Mentor Recorded Sessions
                </h3>
                <p className="text-[10px] text-stone-500 font-medium">
                  Watch class replays and recorded playbacks uploaded specifically by your mentor
                </p>
              </div>
            </div>

            <button
              onClick={() => onNavigate('videos')}
              className="text-xs font-bold text-amber-800 hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer"
            >
              <span>All Recorded Sessions</span>
              <ChevronRight size={13} />
            </button>
          </div>

          {courses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {courses.slice(0, 3).map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedReplay(c)}
                  className="rounded-2xl p-3 bg-stone-50/80 hover:bg-amber-50/40 border border-stone-200/70 hover:border-amber-300/80 transition-all cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="aspect-video w-full rounded-xl bg-stone-200/80 overflow-hidden relative shadow-inner">
                      {c.thumbnail ? (
                        <img src={c.thumbnail} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-stone-400">
                          <Film size={28} />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                        <div className="w-9 h-9 rounded-full bg-stone-900/90 text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                          <Play size={13} className="fill-white ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <div>
                      <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200/80 inline-block mb-1">
                        {c.category_name || studentDomain}
                      </span>
                      <h4 className="text-xs font-bold text-stone-900 line-clamp-1 group-hover:text-amber-900 transition-colors">
                        {c.title}
                      </h4>
                      <p className="text-[11px] text-stone-500 line-clamp-2 mt-0.5 font-normal">
                        {c.description || 'Full interactive lecture playback with code checkpoint walkthroughs.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-stone-500 pt-2 border-t border-stone-200/60 font-medium">
                    <span>{c.total_lessons || 1} Parts</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedReplay(c);
                      }}
                      className="text-amber-800 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <span>Watch Replay</span>
                      <ChevronRight size={11} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-stone-50/50 border border-stone-200/60 text-center space-y-2">
              <Film size={24} className="text-stone-400 mx-auto" />
              <h4 className="text-sm font-bold text-stone-800">No recorded sessions uploaded yet</h4>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Class recordings will appear here after your mentor hosts and uploads the recorded playback.
              </p>
            </div>
          )}

        </div>

        {/* 1-Click Modal Video Replay Player */}
        <LiveReplayModal
          isOpen={Boolean(selectedReplay)}
          session={selectedReplay}
          onClose={() => setSelectedReplay(null)}
        />

      </div>
    );
  }

  /* ═══════════════════════════════════════════════════════════════════
     COURSE MODE DASHBOARD: CLEAN EDITORIAL SELF-PACED ACADEMY
  ═══════════════════════════════════════════════════════════════════ */
  const primaryCourse = courses && courses.length > 0 ? courses[0] : null;
  const primaryProgress = primaryCourse ? Math.round(Number(primaryCourse.progress_percentage || primaryCourse.progress || 0)) : 0;

  return (
    <div className="w-full space-y-4 select-none text-stone-800 animate-fade-in pb-4">

      {/* ── TOP GREETING BAR ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-stone-900">
            Welcome back, {studentName}
          </h1>
          <p className="text-stone-600 text-xs font-medium">
            Access your active courses, learning targets, doubt sessions, and academic forum.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/70 backdrop-blur-xl border border-white/90 shadow-xs text-xs font-semibold text-stone-700">
          <Sparkles size={13} className="text-amber-700" />
          <span>Keep your momentum high today</span>
        </div>
      </div>

      {/* ── 4 UNIFIED GLASS STAT CARDS ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        
        {/* Card 1: Streak */}
        <div className="rounded-3xl p-4 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white transition-all group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Streak</span>
            <div className="w-8 h-8 rounded-xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-stone-700">
              <Trophy size={14} />
            </div>
          </div>
          <div className="text-2xl font-black text-stone-900 tracking-tight">
            {streakDays} <span className="text-xs font-semibold text-stone-500">Days</span>
          </div>
        </div>

        {/* Card 2: Enrolled Courses */}
        <div className="rounded-3xl p-4 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white transition-all group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Courses</span>
            <div className="w-8 h-8 rounded-xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-stone-700">
              <BookOpen size={14} />
            </div>
          </div>
          <div className="text-2xl font-black text-stone-900 tracking-tight">
            {enrolledCount}
          </div>
        </div>

        {/* Card 3: Lessons Completed */}
        <div className="rounded-3xl p-4 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white transition-all group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Lessons</span>
            <div className="w-8 h-8 rounded-xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-stone-700">
              <CheckCircle2 size={14} />
            </div>
          </div>
          <div className="text-2xl font-black text-stone-900 tracking-tight">
            {completedLessonsTotal}/{totalLessonsTotal || (completedLessonsTotal > 0 ? completedLessonsTotal : 0)}
          </div>
        </div>

        {/* Card 4: Certificates */}
        <div className="rounded-3xl p-4 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white transition-all group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Certificates</span>
            <div className="w-8 h-8 rounded-xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-stone-700">
              <Award size={14} />
            </div>
          </div>
          <div className="text-2xl font-black text-stone-900 tracking-tight">
            {certificatesCount}
          </div>
        </div>

      </div>

      {/* ── ROW 2: PRIMARY SPOTLIGHT (8 cols) + MOTIVATION & GOAL (4 cols) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        
        {/* Spotlight Learning Course */}
        <div className="lg:col-span-8 rounded-3xl p-5 sm:p-6 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] flex flex-col justify-between space-y-4">
          
          <div className="space-y-3">
            <div className="flex items-center justify-end">
              <span className="text-xs font-mono font-bold text-stone-900 px-3 py-0.5 rounded-full bg-stone-100 border border-stone-200/80">
                {primaryProgress}% Completed
              </span>
            </div>

            {primaryCourse ? (
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {primaryCourse.thumbnail && (
                  <div className="w-full sm:w-44 aspect-video sm:aspect-[4/3] rounded-2xl overflow-hidden bg-stone-900/5 shrink-0 border border-stone-200/60 shadow-inner flex items-center justify-center p-1.5">
                    <img
                      src={primaryCourse.thumbnail}
                      alt={primaryCourse.title}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>
                )}
                <div className="flex-1 space-y-1.5">
                  <h2 className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight leading-snug">
                    {primaryCourse.title}
                  </h2>
                  <p className="text-stone-600 text-xs sm:text-sm line-clamp-2 leading-relaxed font-normal">
                    {primaryCourse.description || 'Watch HD module video lessons, solve checkpoints, and complete module assignments.'}
                  </p>
                </div>
              </div>
            ) : (
              <h2 className="text-lg font-black text-stone-700">No active course selected</h2>
            )}

            {/* Clean Editorial Progress Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="w-full h-2 rounded-full bg-stone-200/60 overflow-hidden">
                <div 
                  className="h-full bg-stone-900 rounded-full transition-all duration-700"
                  style={{ width: `${Math.min(100, Math.max(6, primaryProgress))}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-500 font-medium">
                <span>{primaryCourse?.completed_lessons || 0} of {primaryCourse?.total_lessons || 1} lessons completed</span>
                <span className="text-amber-800 font-semibold">Auto-syncs real-time</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {primaryCourse && (
              <button
                onClick={() => onOpenCourse(primaryCourse.id)}
                className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-xs shadow-sm hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center gap-2 cursor-pointer"
              >
                <Play size={13} className="fill-amber-50" />
                <span>Continue Course & Video</span>
              </button>
            )}

            <button
              onClick={() => onNavigate('courses')}
              className="px-4 py-2.5 rounded-xl bg-white/80 hover:bg-white border border-stone-200/80 text-stone-800 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs hover:border-stone-300"
            >
              <span>Browse All Courses</span>
              <ChevronRight size={13} />
            </button>
          </div>

        </div>

        {/* Motivation, Streak Target & Badges */}
        <div className="lg:col-span-4 rounded-3xl p-5 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] flex flex-col justify-between space-y-3">
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-amber-600">
                <Flame size={16} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wide">Daily Goal & Streak</h3>
                <span className="text-[10px] text-stone-500 font-medium">Daily Habit</span>
              </div>
            </div>
            <span className="text-[10px] font-bold text-amber-950 bg-amber-100/90 border border-amber-300/80 px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Flame size={11} className="text-amber-700" />
              <span>Day {streakDays}</span>
            </span>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-stone-800 font-bold leading-snug">
              Complete 1 lesson today to keep your streak burning!
            </p>
            <p className="text-[11px] text-stone-500 font-normal leading-relaxed">
              Daily habit creates mastery. Consistent learners graduate 3x faster with verified credentials.
            </p>
          </div>

          {/* Mini Milestone Badges */}
          <div className="pt-2 border-t border-stone-100">
            <span className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5">Earned Milestones</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-stone-100/80 text-stone-800 border border-stone-200/80 shadow-2xs flex items-center gap-1">
                <Trophy size={11} className="text-amber-600" />
                <span>Early Bird</span>
              </span>
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-stone-100/80 text-stone-800 border border-stone-200/80 shadow-2xs flex items-center gap-1">
                <Zap size={11} className="text-amber-600" />
                <span>Consistent</span>
              </span>
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-stone-100/80 text-stone-800 border border-stone-200/80 shadow-2xs flex items-center gap-1">
                <Target size={11} className="text-amber-600" />
                <span>{primaryProgress}% Track</span>
              </span>
            </div>
          </div>

        </div>

      </div>

      {/* ── ROW 3: THREE COHESIVE CARDS (Wave Graph, Doubt Sessions, Forum) ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        
        {/* Card 1: Weekly Study Activity Wave Graph */}
        <div className="rounded-3xl p-5 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-stone-700">
                <TrendingUp size={15} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wide">Study Activity</h3>
                <span className="text-[10px] text-stone-500 font-medium">Weekly pace</span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100/80 text-amber-950 border border-amber-300/80 shadow-2xs">
              4.8 hrs this week
            </span>
          </div>

          <div className="relative py-1">
            <svg viewBox="0 0 320 85" className="w-full h-16 overflow-visible">
              <defs>
                <linearGradient id="warmWaveGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#b45309" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#b45309" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path 
                d="M 0 65 C 40 65, 60 25, 100 30 C 140 35, 160 65, 200 55 C 240 45, 270 15, 320 20 L 320 85 L 0 85 Z" 
                fill="url(#warmWaveGradient)" 
              />
              <path 
                d="M 0 65 C 40 65, 60 25, 100 30 C 140 35, 160 65, 200 55 C 240 45, 270 15, 320 20" 
                fill="none" 
                stroke="#92400e" 
                strokeWidth="2.2" 
                strokeLinecap="round" 
              />
              <circle cx="100" cy="30" r="3.5" fill="#92400e" stroke="#ffffff" strokeWidth="2" />
              <circle cx="200" cy="55" r="3.5" fill="#92400e" stroke="#ffffff" strokeWidth="2" />
              <circle cx="320" cy="20" r="3.5" fill="#92400e" stroke="#ffffff" strokeWidth="2" />
            </svg>
            <div className="flex items-center justify-between text-[10px] font-medium text-stone-400 pt-1 border-t border-stone-100">
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
              <span>Sun</span>
            </div>
          </div>
        </div>

        {/* Card 2: Hadescore Meet & Doubt Sessions */}
        <div className="rounded-3xl p-5 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/60 flex items-center justify-center text-amber-800">
                <Radio size={14} className="text-amber-700" />
              </div>
              <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wide">Hadescore Meet</h3>
            </div>
            <button
              onClick={() => onNavigate('meetings')}
              className="text-[10px] font-bold text-amber-800 hover:underline cursor-pointer"
            >
              All Meetings ›
            </button>
          </div>

          <div className="space-y-1">
            <span className="text-[9px] font-bold uppercase tracking-wider block text-stone-500">
              Live & Doubt Hub
            </span>
            <h4 className="text-sm font-bold text-stone-900 truncate">
              {activeMeet ? activeMeet.title : 'No active sessions today'}
            </h4>
            <p className="text-[10px] text-stone-500 flex items-center gap-1.5 font-normal">
              <Calendar size={11} className="text-stone-400" />
              <span>
                {activeMeet?.scheduled_start_at
                  ? formatDisplayDateTime(activeMeet.scheduled_start_at)
                  : 'Check upcoming schedules'}
              </span>
            </p>
          </div>

          <button
            onClick={() => onNavigate('meetings')}
            className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs hover:scale-[1.01] active:scale-[0.99]"
          >
            <span>View Meetings Portal</span>
            <ExternalLink size={12} />
          </button>
        </div>

        {/* Card 3: Student Discussion Forum */}
        <div className="rounded-3xl p-5 bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-stone-700">
                <MessageSquare size={14} />
              </div>
              <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wide">Student Community</h3>
            </div>
            <button
              onClick={() => onNavigate('forum')}
              className="text-[10px] font-bold text-amber-800 hover:underline cursor-pointer"
            >
              Open ›
            </button>
          </div>

          <p className="text-[11px] text-stone-600 leading-snug font-normal line-clamp-2">
            Have doubts on course lessons, quizzes, or assignments? Ask questions and discuss solutions with peers & instructors.
          </p>

          <button
            onClick={() => onNavigate('forum')}
            className="w-full py-2.5 rounded-xl bg-white hover:bg-stone-50 text-stone-900 border border-stone-200 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs hover:scale-[1.01] active:scale-[0.99]"
          >
            <MessageSquare size={13} className="text-stone-500" />
            <span>Ask a Question in Community</span>
          </button>
        </div>

      </div>

    </div>
  );
};

export default DashboardTab;
