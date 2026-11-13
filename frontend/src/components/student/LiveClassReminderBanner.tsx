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

  // Poll active meetings every 5 seconds
  const { data: meetings = [] } = useQuery<MeetSessionItem[]>({
    queryKey: ['student-live-reminder-meetings'],
    enabled: Boolean(accessToken && user && user.role === 'STUDENT'),
    refetchInterval: 5000,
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
        initial={{ opacity: 0, y: -16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.98 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full px-3 sm:px-6 lg:px-8 mb-3"
      >
        <div
          className={`relative w-full rounded-2xl p-3 sm:p-4 backdrop-blur-xl border shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all ${
            isCurrentlyLive
              ? 'bg-gradient-to-r from-emerald-950/90 via-stone-900/95 to-teal-950/90 border-emerald-500/50 shadow-emerald-500/10 text-emerald-100'
              : 'bg-gradient-to-r from-amber-950/90 via-stone-900/95 to-rose-950/90 border-amber-500/50 shadow-amber-500/10 text-amber-100'
          }`}
        >
          {/* Left Content */}
          <div className="flex items-center gap-3 min-w-0">
            {/* Live Indicator Beacon */}
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-xs ${
                isCurrentlyLive
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
              }`}
            >
              {isCurrentlyLive ? (
                <Radio size={20} className="animate-pulse" />
              ) : (
                <Clock size={20} className="animate-pulse" />
              )}
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                    isCurrentlyLive
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full animate-ping ${
                      isCurrentlyLive ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  {isCurrentlyLive ? 'Live Class Active' : `Starts in ${countdownFormatted}`}
                </span>
                <span className="text-[11px] font-semibold text-stone-300 truncate">
                  {activeReminder.title}
                </span>
              </div>

              <h4 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                {isCurrentlyLive
                  ? `Your Live Class with ${mentorDisplay} is LIVE right now!`
                  : `Your Live Class with ${mentorDisplay} starts in ${countdownFormatted}!`}
              </h4>
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              onClick={handleJoin}
              className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md transition-all cursor-pointer active:scale-95 ${
                isCurrentlyLive
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950 shadow-emerald-500/30'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-amber-500/30'
              }`}
            >
              <Video size={14} />
              <span>Join Room Now</span>
              <ArrowRight size={13} />
            </button>

            <button
              onClick={handleDismiss}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-stone-400 hover:text-white transition-colors cursor-pointer"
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

