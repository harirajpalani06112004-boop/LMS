'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import {
  Film, Play, Calendar, User, FileText,
  CheckCircle2, AlertCircle, Loader2, ArrowUpRight,
  ShieldCheck, Sparkles, X, Search
} from 'lucide-react';
import { formatDisplayDate } from '../../../utils/dateTimeUtils';
import UniversalVideoPlayer from '../../../components/UniversalVideoPlayer';

const resolveMediaUrl = (url?: string | null): string => {
  if (!url) return '';
  return url.trim();
};

interface LiveSessionRecording {
  id: number;
  title: string;
  description?: string;
  scheduled_time: string;
  meeting_url?: string;
  recording_url?: string;
  status: string;
  created_by_name: string;
  has_viewed_recording?: boolean;
}

export const LiveRecordingsTimelineTab: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useSelector((state: RootState) => state.auth);

  const [search, setSearch] = useState('');
  const [activePlayback, setActivePlayback] = useState<{ id: number; title: string; url: string } | null>(null);

  // 1. Fetch live recordings dispatched to this student
  const { data: rawSessions = [], isLoading, refetch } = useQuery<LiveSessionRecording[]>({
    queryKey: ['student-live-sessions-timeline', user?.id],
    queryFn: async () => {
      const res = await api.get('courses/live/?live_mode=true');
      const list = Array.isArray(res.data) ? res.data : [];
      // Only keep sessions that have a recording or are completed replays
      return list
        .filter((s) => Boolean(s.recording_url))
        .sort((a, b) => new Date(b.scheduled_time).getTime() - new Date(a.scheduled_time).getTime());
    },
    refetchInterval: 15000,
  });

  // Mark recording viewed
  const markViewedMutation = useMutation({
    mutationFn: async (sessionId: number) => {
      await api.post(`courses/live/${sessionId}/mark-recording-viewed/`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-live-sessions-timeline'] });
    },
  });

  const handleStartPlayback = (session: LiveSessionRecording) => {
    if (!session.recording_url) {
      toast.error('Recording video is not available yet.');
      return;
    }
    setActivePlayback({
      id: session.id,
      title: session.title,
      url: resolveMediaUrl(session.recording_url),
    });
    // Auto-mark viewed
    markViewedMutation.mutate(session.id);
  };

  const sessions = rawSessions.filter((s) => {
    const q = search.toLowerCase();
    return s.title.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6 text-xs pb-12 max-w-5xl mx-auto">
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/92 backdrop-blur-xl p-5 sm:p-6 rounded-3xl border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.05)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 flex items-center gap-2.5">
              <Film className="text-[#0052FF]" size={24} />
              <span>Live Class Recordings & Session Replays</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 text-[#0052FF] border border-blue-200">
              Live Mentoring Feed
            </span>
          </div>
          <p className="text-slate-500 text-xs mt-1 font-medium">
            Watch class recordings and access session notes sent directly by your mentor, stamped with date.
          </p>
        </div>

        {/* Anti-Piracy Protection Badge */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 text-[#0052FF] border border-blue-200/80 text-[11px] font-bold shrink-0">
          <ShieldCheck size={14} />
          <span>Forensic Watermarked</span>
        </div>
      </div>

      {/* ── SEARCH BAR ── */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by topic, lesson name, or keyword..."
          className="w-full h-10 pl-10 pr-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none focus:border-[#0052FF] shadow-2xs"
        />
      </div>

      {/* ── TIMELINE LIST ── */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="animate-spin text-[#0052FF]" size={32} />
          <p className="text-xs text-slate-500 font-bold">Loading your class recordings...</p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white/92 backdrop-blur-xl border border-white/95 shadow-xs space-y-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0052FF] mx-auto flex items-center justify-center border border-blue-200">
            <Film size={24} />
          </div>
          <h3 className="font-extrabold text-base text-slate-900">No Class Replays Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
            Once your mentor conducts a live class and uploads the recording, it will appear here in chronological order with date stamping.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((session, idx) => {
            const notesMatch = session.description?.match(/\[Session Notes Attachment\]:\s*([^\s]+)/);
            const rawNotes = notesMatch
              ? notesMatch[1]
              : session.meeting_url && !session.meeting_url.includes('/meet/room')
              ? session.meeting_url
              : null;
            const notesLink = resolveMediaUrl(rawNotes);
            const cleanDescription = (session.description || '')
              .replace(/\[Session Notes Attachment\]:\s*[^\s]+/, '')
              .trim();

            const isViewed = session.has_viewed_recording;

            return (
              <div
                key={session.id}
                className="bg-white/92 backdrop-blur-xl border border-white/95 hover:border-blue-200 rounded-3xl p-5 sm:p-6 transition-all shadow-[0_8px_24px_-4px_rgba(20,60,140,0.05)] space-y-4 relative overflow-hidden group"
              >
                {/* Top Bar: Date Stamp & Watch Status */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    {/* Primary Date Stamp */}
                    <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-50 text-[#0052FF] border border-blue-200/80 font-black text-xs shadow-2xs">
                      <Calendar size={13} />
                      <span>{formatDisplayDate(session.scheduled_time)}</span>
                    </div>
                  </div>

                  {/* Watched Status */}
                  <div>
                    {isViewed ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        <CheckCircle2 size={12} className="text-emerald-500" />
                        <span>Completed / Watched</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-50 text-[#0052FF] border border-blue-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF] animate-pulse" />
                        <span>New Replay Available</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Session Content */}
                <div className="space-y-2">
                  <h3 className="text-lg font-black text-slate-900 group-hover:text-[#0052FF] transition-colors">
                    {session.title}
                  </h3>
                  {cleanDescription && (
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">
                      {cleanDescription}
                    </p>
                  )}
                </div>

                {/* Action Bar */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                    <User size={13} className="text-[#0052FF]" />
                    <span>Mentor: {session.created_by_name || 'Staff Mentor'}</span>
                  </div>

                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    {notesLink && (
                      <a
                        href={notesLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200/80 hover:bg-blue-50/50 font-bold text-slate-700 text-xs transition-colors"
                      >
                        <FileText size={13} className="text-[#0052FF]" />
                        <span>Session Notes</span>
                        <ArrowUpRight size={11} />
                      </a>
                    )}

                    <button
                      onClick={() => handleStartPlayback(session)}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#0052FF] hover:bg-blue-700 active:scale-95 text-white font-black text-xs shadow-md shadow-blue-600/20 transition-all cursor-pointer"
                    >
                      <Play size={13} fill="currentColor" />
                      <span>Watch Replay</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── PLAYBACK MODAL (SECURE FORENSIC WATERMARKED PLAYER) ── */}
      {activePlayback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-black border border-white/10 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl space-y-2 p-4">
            <div className="flex items-center justify-between px-2 pb-2 border-b border-white/10">
              <span className="font-extrabold text-white text-sm truncate">{activePlayback.title}</span>
              <button
                onClick={() => setActivePlayback(null)}
                className="p-1.5 rounded-xl text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-black aspect-video flex items-center justify-center">
              <UniversalVideoPlayer src={activePlayback.url} title={activePlayback.title} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveRecordingsTimelineTab;
