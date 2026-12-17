import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import api from '../../services/api';
import { 
  Radio, Video, ArrowRight, X, Clock, 
  Sparkles, UserCheck, ExternalLink, ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface MeetSessionItem {
  id: number;
  meeting_id: string;
  secure_room_id: string;
  title: string;
  mentor_name?: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  status: string;
  is_live?: boolean;
  is_upcoming?: boolean;
}

export const LiveClassReminderBanner: React.FC = () => {
  const navigate = useNavigate();
  const { user, accessToken } = useSelector((state: RootState) => state.auth);
  const [dismissedIds, setDismissedIds] = useState<number[]>([]);
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  // Real-time ticking clock for second-by-second countdown
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Poll active meetings every 30 seconds
  const { data: meetings = [] } = useQuery<MeetSessionItem[]>({
    queryKey: ['student-live-reminder-meetings'],
    enabled: Boolean(accessToken && user && user.role === 'STUDENT'),
    refetchInterval: 30000,
    queryFn: async () => {
      const res = await api.get('meet/student/meetings/');
      return res.data;
    },
  });

  // Find session starting within 5 minutes (300,000 ms) or currently live
  const activeReminder = meetings.find((session) => {
    if (dismissedIds.includes(session.id)) return false;
    if (session.status === 'CANCELLED' || session.status === 'COMPLETED') return false;

    const startMs = new Date(session.scheduled_start_at).getTime();
    const endMs = session.scheduled_end_at
      ? new Date(session.scheduled_end_at).getTime()
      : startMs + 60 * 60 * 1000;

    // 1. Live right now
    if (session.is_live || (currentTime >= startMs && currentTime <= endMs)) {
      return true;
    }

    // 2. Starts within next 5 minutes
    const diffMs = startMs - currentTime;
    return diffMs > 0 && diffMs <= 5 * 60 * 1000;
  });

  if (!activeReminder) return null;

  const startMs = new Date(activeReminder.scheduled_start_at).getTime();
  const endMs = activeReminder.scheduled_end_at
    ? new Date(activeReminder.scheduled_end_at).getTime()
    : startMs + 60 * 60 * 1000;
  const isCurrentlyLive = activeReminder.is_live || (currentTime >= startMs && currentTime <= endMs);
  const diffMs = Math.max(0, startMs - currentTime);

  const minsLeft = Math.floor(diffMs / 60000);
  const secsLeft = Math.floor((diffMs % 60000) / 1000);
  const countdownFormatted = `${minsLeft}m ${secsLeft < 10 ? '0' : ''}${secsLeft}s`;

  const mentorDisplay = activeReminder.mentor_name && !activeReminder.mentor_name.toLowerCase().includes('admin')
    ? activeReminder.mentor_name
    : 'Your Mentor';

  const handleJoin = () => {
    navigate(`/meet/room/${activeReminder.secure_room_id}`);
  };

  const handleDismiss = () => {
    setDismissedIds((prev) => [...prev, activeReminder.id]);
  };

  return (
    <AnimatePresence>
      <motion.div
        key={`reminder-${activeReminder.id}`}
        initial={{ opacity: 0, y: -20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -20, scale: 0.98 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="w-full px-2 sm:px-6 lg:px-8 mb-3 select-none"
      >
        <div
          className={`relative w-full rounded-2xl p-3 sm:p-3.5 backdrop-blur-xl border shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 transition-all ${
            isCurrentlyLive
              ? 'bg-white/95 text-slate-900 border-blue-200/90 shadow-[0_4px_24px_rgba(0,82,255,0.1)]'
              : 'bg-white/95 text-slate-900 border-blue-100/90 shadow-[0_4px_18px_rgba(20,60,140,0.06)]'
          }`}
        >
          {/* Left Content */}
          <div className="flex items-center gap-3 min-w-0">
            {/* Live Indicator Beacon */}
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-2xs ${
                isCurrentlyLive
                  ? 'bg-blue-50 text-[#0052FF] border-blue-200 shadow-blue-200/40'
                  : 'bg-blue-50/70 text-blue-600 border-blue-100 shadow-blue-100/30'
              }`}
            >
              {isCurrentlyLive ? (
                <Radio size={18} className="animate-pulse" />
              ) : (
                <Clock size={18} className="animate-pulse" />
              )}
            </div>

            <div className="min-w-0 space-y-0.5 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span
                  className={`text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border flex items-center gap-1 shadow-2xs ${
                    isCurrentlyLive
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-blue-50 text-[#0052FF] border-blue-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isCurrentlyLive ? 'bg-white animate-ping' : 'bg-[#0052FF] animate-ping'
                    }`}
                  />
                  {isCurrentlyLive ? 'LIVE NOW' : `Starts in ${countdownFormatted}`}
                </span>
                <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 truncate max-w-[160px] xs:max-w-xs sm:max-w-md">
                  {activeReminder.title}
                </span>
              </div>

              <h4 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5 truncate">
                {isCurrentlyLive ? (
                  <>
                    <span className="font-black text-[#0052FF] shrink-0">LIVE CLASS:</span>
                    <span className="font-bold text-slate-800 truncate">{activeReminder.title}</span>
                    <span className="text-slate-500 text-[11px] font-medium hidden md:inline shrink-0">with Mentor {mentorDisplay}</span>
                  </>
                ) : (
                  <>
                    <span className="font-black text-[#0052FF] shrink-0">Upcoming:</span>
                    <span className="font-bold text-slate-800 truncate">{activeReminder.title} in {countdownFormatted}!</span>
                  </>
                )}
              </h4>
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-1 sm:pt-0 border-t sm:border-0 border-slate-100">
            <button
              onClick={handleJoin}
              className={`flex-1 sm:flex-initial px-4 sm:px-5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer hover:scale-102 active:scale-98 ${
                isCurrentlyLive
                  ? 'bg-[#0052FF] hover:bg-blue-700 text-white shadow-blue-600/25'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {isCurrentlyLive && <Radio size={13} className="animate-pulse text-white shrink-0" />}
                <span>{isCurrentlyLive ? 'Join Class Now' : 'Join Room'}</span>
              </span>
              <ArrowRight size={13} />
            </button>

            <button
              onClick={handleDismiss}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              title="Dismiss reminder"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default LiveClassReminderBanner;

