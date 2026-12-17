import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import api from '../../../services/api';
import { Video, Calendar, Clock, User, Shield, ExternalLink, CheckCircle2 } from 'lucide-react';

interface StudentMeetingItem {
  id: number;
  meeting_id: string;
  secure_room_id: string;
  title: string;
  description?: string;
  meeting_type: string;
  course_title?: string;
  organizer_name: string;
  mentor_name?: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  status: string;
  is_live: boolean;
  is_upcoming: boolean;
  is_completed: boolean;
}

export const StudentMeetingsTab: React.FC = () => {
  const location = useLocation();
  const { user } = useSelector((state: RootState) => state.auth);
  const isLive =
    (user as any)?.student_type === 'LIVE' ||
    (user as any)?.student_type === 'LIVE_CLASS' ||
    location.pathname.startsWith('/live-student') ||
    location.pathname.startsWith('/live');
  const targetMode = isLive ? 'LIVE' : 'COURSE';

  const formatMentorDisplay = (name?: string, mentor?: string) => {
    let chosen = mentor || name || 'Hadescore Team';
    if (
      chosen.toLowerCase().includes('admin') ||
      chosen.toLowerCase().includes('super') ||
      chosen.toLowerCase().includes('hadescore')
    ) {
      return 'Hadescore Team';
    }
    chosen = chosen.replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim();
    return chosen || 'Hadescore Team';
  };

  const { data: meetings = [], isLoading } = useQuery<StudentMeetingItem[]>({
    queryKey: ['student-meetings-list', targetMode],
    queryFn: async () => {
      const res = await api.get('meet/student/meetings/', {
        params: { mode: targetMode }
      });
      return res.data || [];
    },
    refetchInterval: 15000,
  });

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // Meetings stay strictly in LIVE until the scheduled end time has genuinely passed
  const liveMeetings = meetings.filter((m) => {
    const startMs = m.scheduled_start_at ? new Date(m.scheduled_start_at).getTime() : 0;
    const endMs = m.scheduled_end_at ? new Date(m.scheduled_end_at).getTime() : 0;
    const isPastEnd = endMs > 0 && endMs <= now;
    if (isPastEnd) return false;
    return m.is_live || m.status === 'LIVE' || m.status === 'ACTIVE' || (startMs <= now && (endMs === 0 || endMs > now));
  });

  const upcomingMeetings = meetings.filter((m) => {
    const startMs = m.scheduled_start_at ? new Date(m.scheduled_start_at).getTime() : 0;
    const endMs = m.scheduled_end_at ? new Date(m.scheduled_end_at).getTime() : 0;
    const isPastEnd = endMs > 0 && endMs <= now;
    if (isPastEnd) return false;
    const isLive = m.is_live || m.status === 'LIVE' || (startMs <= now && (endMs === 0 || endMs > now));
    return !isLive && (m.is_upcoming || m.status === 'SCHEDULED' || startMs > now);
  });

  const completedMeetings = meetings.filter((m) => {
    const endMs = m.scheduled_end_at ? new Date(m.scheduled_end_at).getTime() : 0;
    // Only transition to History/Completed when the meeting's scheduled end time is over
    return endMs > 0 && endMs <= now;
  });

  return (
    <div className="space-y-6 select-none font-sans text-slate-800">
      {/* ── HEADER ── */}
      <div className="p-4 sm:p-6 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.06)]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-white flex items-center justify-center shadow-xs flex-shrink-0 bg-[#0052FF]">
            <Video size={18} strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 leading-tight">
              {isLive ? 'Live Classes' : 'Doubt Clearing Sessions'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
              {isLive
                ? 'Join your scheduled interactive Live Classes and 1:1 mentor rooms'
                : 'Join your scheduled course doubt clearing webinars and mentor rooms'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] sm:text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-xl border text-blue-900 bg-blue-50 border-blue-200">
            Authorized Access Only
          </span>
        </div>
      </div>

      {/* ── LIVE NOW BANNER (IF ANY) ── */}
      {liveMeetings.length > 0 && (
        <div className="space-y-3">
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block">Live Sessions in Progress</span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveMeetings.map((m) => (
              <div
                key={m.id}
                className="bg-emerald-50/80 border-2 border-emerald-400 p-5 rounded-2xl shadow-xs space-y-4 relative overflow-hidden"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wide">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                      Live Now
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-2">{m.title}</h3>
                    {m.course_title && (
                      <span className="text-xs text-emerald-800 font-semibold block mt-0.5">Course: {m.course_title}</span>
                    )}
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-500 bg-white/80 px-2 py-1 rounded-lg border border-emerald-200">
                    {m.meeting_id}
                  </span>
                </div>

                {m.description && (
                  <p className="text-xs text-slate-600 line-clamp-2 font-normal leading-relaxed">{m.description}</p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-emerald-200/80">
                  <div className="text-[11px] text-slate-600 space-y-0.5">
                    <span className="block font-semibold">Mentor: {formatMentorDisplay(m.organizer_name, m.mentor_name)}</span>
                    <span className="block text-slate-500 text-[10px]">
                      {new Date(m.scheduled_start_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} -{' '}
                      {new Date(m.scheduled_end_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <a
                    href={`/meet/room/${m.secure_room_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 w-full sm:w-auto"
                  >
                    <Video size={13} />
                    <span>Join Hadescore Meet</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── UPCOMING SCHEDULED SESSIONS ── */}
      <div className="p-6 rounded-2xl space-y-4 bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.06)]">
        <div className="border-b border-slate-200 pb-3 flex justify-between items-center">
          <div>
            <h3 className="text-base font-bold text-slate-900">Upcoming Scheduled Meetings</h3>
            <p className="text-xs text-slate-500">Sessions where you have been selected and authorized by your assigned Mentor</p>
          </div>
          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
            {upcomingMeetings.length} Scheduled
          </span>
        </div>

        {isLoading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading your upcoming sessions...</div>
        ) : upcomingMeetings.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
            You have no upcoming scheduled meetings at this moment. You will receive an email invitation when a new session is scheduled.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingMeetings.map((m) => (
              <div key={m.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 uppercase tracking-wide">
                      {m.meeting_type.replace(/_/g, ' ')}
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 mt-1">{m.title}</h4>
                    {m.course_title && (
                      <span className="text-[11px] text-slate-500 block">Course: {m.course_title}</span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 font-bold">{m.meeting_id}</span>
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-600 pt-1 border-t border-slate-200/60">
                  <div className="flex items-center gap-1.5">
                    <Calendar size={12} className="text-slate-400" />
                    <span>{new Date(m.scheduled_start_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock size={12} className="text-slate-400" />
                    <span>
                      {new Date(m.scheduled_start_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200/60">
                  <span className="text-[11px] text-slate-500 font-medium">Mentor: {formatMentorDisplay(m.organizer_name, m.mentor_name)}</span>
                  {(() => {
                    const schedStart = m.scheduled_start_at ? new Date(m.scheduled_start_at) : null;
                    if (!schedStart || isNaN(schedStart.getTime())) {
                      return <span className="text-slate-400 text-xs">Date unavailable</span>;
                    }
                    const now = new Date();
                    const isFutureDay =
                      new Date(schedStart.getFullYear(), schedStart.getMonth(), schedStart.getDate()).getTime() >
                      new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

                    if (isFutureDay) {
                      return (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-semibold border border-slate-200">
                          Opens on {schedStart.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        </span>
                      );
                    }

                    return (
                      <a
                        href={`/meet/room/${m.secure_room_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1 w-full sm:w-auto"
                      >
                        <span>Enter Room</span>
                        <ExternalLink size={10} />
                      </a>
                    );
                  })()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── COMPLETED SESSIONS ── */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-slate-900">Meeting History & Completed Sessions</h3>
          <p className="text-xs text-slate-500">Record of past video sessions you attended</p>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="min-w-[550px] w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Meeting ID</th>
                <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Title</th>
                <th className="py-3 px-3 sm:px-4 hidden sm:table-cell whitespace-nowrap">Type</th>
                <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Date</th>
                <th className="py-3 px-3 sm:px-4 hidden lg:table-cell whitespace-nowrap">Mentor</th>
                <th className="py-3 px-3 sm:px-4 text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {completedMeetings.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3 sm:px-4 font-mono font-bold text-slate-900 text-[10px] sm:text-xs">{m.meeting_id}</td>
                  <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 truncate">{m.title}</td>
                  <td className="py-3 px-3 sm:px-4 text-slate-600 hidden sm:table-cell whitespace-nowrap text-[10px]">{m.meeting_type.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-3 sm:px-4 text-slate-600 text-[10px] sm:text-xs">
                    {m.scheduled_start_at ? new Date(m.scheduled_start_at).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '—'}
                  </td>
                  <td className="py-3 px-3 sm:px-4 text-slate-600 hidden lg:table-cell text-[10px]">{formatMentorDisplay(m.organizer_name, m.mentor_name)}</td>
                  <td className="py-3 px-3 sm:px-4 text-center">
                    <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase whitespace-nowrap">
                      Completed
                    </span>
                  </td>
                </tr>
              ))}

              {completedMeetings.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-3 text-center text-slate-400 font-medium">
                    No completed sessions on record.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default StudentMeetingsTab;

