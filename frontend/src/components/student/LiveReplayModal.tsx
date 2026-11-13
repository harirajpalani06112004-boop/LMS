import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import {
  X, Play, Film, Clock, Download, FileText, CheckCircle2,
  Sparkles, Layers, UserCheck, ChevronRight, RotateCcw, RotateCw,
  Gauge, AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { UniversalVideoPlayer } from '../UniversalVideoPlayer';
import { downloadFileDirectly } from '../../utils/downloadHelper';

interface SessionLesson {
  id: number;
  title: string;
  content?: string;
  video_url?: string;
  cf_stream_id?: string;
  pdf_ppt_url?: string;
  zip_source_url?: string;
  additional_notes?: string;
  estimated_duration?: number;
  order?: number;
}

interface LiveReplayModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: {
    id: number;
    title: string;
    description?: string;
    category_name?: string;
    mentor_name?: string;
    thumbnail?: string;
    video_url?: string;
    notes_url?: string;
  } | null;
}

export const LiveReplayModal: React.FC<LiveReplayModalProps> = ({ isOpen, onClose, session }) => {
  const [selectedLessonIndex, setSelectedLessonIndex] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch lessons / parts for this session
  const { data: lessons = [], isLoading } = useQuery<SessionLesson[]>({
    queryKey: ['session-replay-lessons', session?.id],
    enabled: Boolean(isOpen && session?.id),
    queryFn: async () => {
      const res = await api.get(`lessons/?course=${session?.id}`);
      return res.data;
    },
  });

  // Reset selected part when session changes
  useEffect(() => {
    setSelectedLessonIndex(0);
    setPlaybackSpeed(1);
  }, [session?.id]);

  if (!isOpen || !session) return null;

  const currentLesson: SessionLesson | null = lessons[selectedLessonIndex] || (lessons.length > 0 ? lessons[0] : null);

  // Determine active video source (prioritise lesson video, then stream ID, then fallback session video)
  const videoSource =
    currentLesson?.video_url ||
    currentLesson?.cf_stream_id ||
    session.video_url ||
    '';

  // Notes/PDF attachment url
  const notesDownloadUrl =
    currentLesson?.pdf_ppt_url ||
    currentLesson?.zip_source_url ||
    session.notes_url ||
    null;

  const speedOptions = [0.75, 1, 1.25, 1.5, 2];

  const handleSpeedSelect = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const handleSeek = (secondsDelta: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime + secondsDelta);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 select-none overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-stone-950/80 backdrop-blur-md"
        />

        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-4xl max-h-[92vh] bg-stone-900 border border-stone-800 rounded-3xl shadow-[0_24px_64px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden text-stone-100 z-10"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-stone-900/90 border-b border-stone-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-violet-500/20 text-violet-400 flex items-center justify-center shrink-0 border border-violet-500/30">
                <Film size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Recorded Session Replay
                  </span>
                  {session.category_name && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-300 border border-violet-500/20 flex items-center gap-1">
                      <Layers size={10} />
                      {session.category_name}
                    </span>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-stone-100 truncate">
                  {currentLesson?.title || session.title}
                </h3>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-stone-100 transition-colors cursor-pointer shrink-0"
              title="Close Replay (Esc)"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body Content - Scrollable if needed */}
          <div className="overflow-y-auto flex-1 p-4 sm:p-5 space-y-4">
            {/* Video Player Box */}
            <div className="rounded-2xl overflow-hidden bg-black aspect-video relative border border-stone-800 shadow-xl">
              {isLoading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-stone-400 gap-2">
                  <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-semibold">Loading class recording...</span>
                </div>
              ) : videoSource ? (
                <UniversalVideoPlayer
                  src={videoSource}
                  title={currentLesson?.title || session.title}
                  videoRef={videoRef}
                  autoPlay={true}
                  className="w-full h-full"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-stone-400 p-6 text-center space-y-2">
                  <Film size={36} className="text-stone-600 mb-1" />
                  <h4 className="text-sm font-bold text-stone-300">Recording processing</h4>
                  <p className="text-xs text-stone-500 max-w-sm">
                    Your mentor will upload or publish the final video recording shortly. Check back in a few moments.
                  </p>
                </div>
              )}
            </div>

            {/* Quick Playback Bar: 1.25x / 1.5x Speed Controls & Notes Download */}
            <div className="p-3.5 rounded-2xl bg-stone-800/50 border border-stone-800 flex flex-wrap items-center justify-between gap-3">
              {/* Speed Buttons */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-stone-400 mr-1 flex items-center gap-1">
                  <Gauge size={13} className="text-violet-400" />
                  <span>Speed:</span>
                </span>
                {speedOptions.map((spd) => (
                  <button
                    key={spd}
                    onClick={() => handleSpeedSelect(spd)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      playbackSpeed === spd
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'bg-stone-800 text-stone-300 hover:bg-stone-700 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}

                <div className="h-4 w-px bg-stone-700 mx-1 hidden sm:block" />

                <button
                  onClick={() => handleSeek(-10)}
                  className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                  title="Rewind 10 seconds"
                >
                  <RotateCcw size={12} />
                  <span className="text-[10px]">-10s</span>
                </button>
                <button
                  onClick={() => handleSeek(10)}
                  className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                  title="Forward 10 seconds"
                >
                  <RotateCw size={12} />
                  <span className="text-[10px]">+10s</span>
                </button>
              </div>

              {/* Download PDF Notes Action */}
              <div>
                {notesDownloadUrl ? (
                  <button
                    onClick={() => downloadFileDirectly(notesDownloadUrl, `${session.title}-notes.pdf`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-600 text-white text-xs font-bold transition-all cursor-pointer shadow-sm active:scale-95"
                  >
                    <Download size={13} />
                    <span>Download Session Notes (PDF)</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 text-[11px] text-stone-400 px-2 py-1">
                    <FileText size={13} className="text-stone-500" />
                    <span>Handouts & Notes sync in real-time</span>
                  </div>
                )}
              </div>
            </div>

            {/* Multiple Parts Selector (If mentor split session into Parts) */}
            {lessons.length > 1 && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                  Session Parts ({lessons.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {lessons.map((lsn, idx) => (
                    <button
                      key={lsn.id}
                      onClick={() => setSelectedLessonIndex(idx)}
                      className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        selectedLessonIndex === idx
                          ? 'bg-violet-600/20 border-violet-500 text-white'
                          : 'bg-stone-800/40 border-stone-800 text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">Part {idx + 1}: {lsn.title}</p>
                        {lsn.estimated_duration && (
                          <span className="text-[10px] text-stone-400 flex items-center gap-1 mt-0.5">
                            <Clock size={10} />
                            <span>{lsn.estimated_duration} mins</span>
                          </span>
                        )}
                      </div>
                      <Play size={12} className={selectedLessonIndex === idx ? 'text-violet-400' : 'text-stone-500'} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Session Notes & Details */}
            <div className="p-4 rounded-2xl bg-stone-850/60 border border-stone-800 text-xs text-stone-300 space-y-1.5 leading-relaxed">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-stone-200 uppercase tracking-wide text-[11px] flex items-center gap-1.5">
                  <Sparkles size={12} className="text-violet-400" />
                  <span>Session Synopsis &amp; Key Checkpoints</span>
                </h4>
                {session.mentor_name && (
                  <span className="text-[10px] font-semibold text-stone-400 flex items-center gap-1">
                    <UserCheck size={11} className="text-emerald-400" />
                    <span>Conducted by {session.mentor_name}</span>
                  </span>
                )}
              </div>
              <p className="text-stone-400">
                {currentLesson?.content || currentLesson?.additional_notes || session.description || 'Interactive live cohort class session recording and topic walkthrough.'}
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default LiveReplayModal;

