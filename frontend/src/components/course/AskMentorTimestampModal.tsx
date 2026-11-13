import React, { useState, useRef } from 'react';
import { 
  X, MessageSquare, Mic, MicOff, Send, Clock, Sparkles, CheckCircle2, AlertCircle, Play, Square 
} from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

interface AskMentorTimestampModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: number;
  courseTitle: string;
  lessonId: number;
  lessonTitle: string;
  currentVideoTime: number;
  onNavigateToChat?: () => void;
}

export const AskMentorTimestampModal: React.FC<AskMentorTimestampModalProps> = ({
  isOpen,
  onClose,
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  currentVideoTime,
  onNavigateToChat,
}) => {
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  
  // Voice Note Recording
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [recordDuration, setRecordDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);

  if (!isOpen) return null;

  const formatSeconds = (sec: number) => {
    const s = Math.floor(sec || 0);
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formattedTime = formatSeconds(currentVideoTime);

  // ── Voice Recording Helpers ──
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(audioBlob);
        setAudioBlobUrl(url);

        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          setAudioBase64(reader.result as string);
        };

        stream.getTracks().forEach(t => t.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordDuration(0);
      timerRef.current = setInterval(() => {
        setRecordDuration(prev => prev + 1);
      }, 1000);
    } catch {
      toast.error('Microphone access denied. You can still type your question below.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(timerRef.current);
    }
  };

  const clearRecording = () => {
    setAudioBlobUrl(null);
    setAudioBase64(null);
    setRecordDuration(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() && !audioBase64) {
      toast.error('Please write a question or record a voice note');
      return;
    }

    setSending(true);
    try {
      // Structure formatted content with timestamp & lesson context
      let contentPayload = `⏱️ [DOUBT @ ${formattedTime} | ${lessonTitle}]\n\n${question.trim()}`;
      if (audioBase64) {
        contentPayload += `\n[VOICE_NOTE:${audioBase64}]`;
      }

      // Check if there is a primary discussion post for this course or create a new one
      const postsRes = await api.get(`courses/discussions/posts/?course=${courseId}`);
      const posts = postsRes.data || [];

      if (posts.length > 0) {
        // Post as comment in the course discussion thread
        await api.post('courses/discussions/comments/', {
          post: posts[0].id,
          content: contentPayload,
        });
      } else {
        // Create new post
        await api.post('courses/discussions/posts/', {
          course: courseId,
          title: `Doubt in ${lessonTitle} @ ${formattedTime}`,
          content: contentPayload,
        });
      }

      toast.success('Doubt sent to Mentor! They will reply in your Community chat.', { duration: 4000 });
      setQuestion('');
      clearRecording();
      onClose();

      if (onNavigateToChat) {
        onNavigateToChat();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to send doubt. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg rounded-3xl bg-white/95 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_20px_50px_rgba(0,0,0,0.25)] p-6 space-y-4 text-stone-900 animate-scale-up">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100/90 text-amber-900 flex items-center justify-center">
              <MessageSquare size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black text-stone-900">Ask Mentor About This Moment</h3>
              <p className="text-[11px] text-stone-500 font-medium">Direct WhatsApp-style link to your academic mentor</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Video Moment Context Badge */}
        <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[9px] uppercase font-bold text-amber-800 tracking-wider block">Context Captured</span>
            <h4 className="text-xs font-black text-stone-900 truncate max-w-xs">{lessonTitle}</h4>
          </div>
          <span className="px-3 py-1 rounded-full bg-stone-900 text-amber-50 font-mono font-black text-xs flex items-center gap-1.5 shadow-2xs">
            <Clock size={12} className="text-amber-300" />
            <span>{formattedTime}</span>
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Question Input */}
          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
              Describe what is confusing or ask a question:
            </label>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Sir, why did you pass this argument here? Or does this mutate the state directly?"
              rows={3}
              className="w-full p-3 text-xs rounded-2xl bg-stone-50 border border-stone-200 text-stone-900 font-medium outline-none focus:border-stone-400 focus:bg-white resize-none shadow-inner"
              autoFocus
            />
          </div>

          {/* Optional Voice Note Recording */}
          <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-stone-600 flex items-center gap-1">
                <Mic size={11} />
                <span>Optional Voice Note for Mentor</span>
              </span>
              {audioBlobUrl && (
                <button
                  type="button"
                  onClick={clearRecording}
                  className="text-[10px] text-rose-600 font-bold hover:underline"
                >
                  Remove audio
                </button>
              )}
            </div>

            {audioBlobUrl ? (
              <div className="flex items-center gap-2">
                <audio src={audioBlobUrl} controls className="w-full h-8" />
              </div>
            ) : isRecording ? (
              <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-rose-50 border border-rose-200">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-ping" />
                  <span className="text-xs font-mono font-bold text-rose-900">
                    Recording: {formatSeconds(recordDuration)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={stopRecording}
                  className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold text-xs flex items-center gap-1 hover:bg-rose-700"
                >
                  <Square size={11} fill="white" />
                  <span>Done</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                className="w-full py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Mic size={13} className="text-amber-800" />
                <span>Record Quick Voice Note</span>
              </button>
            )}
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="px-4 py-2 rounded-xl text-stone-600 font-bold text-xs hover:bg-stone-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending || (!question.trim() && !audioBase64)}
              className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-amber-50 font-bold text-xs shadow-2xs flex items-center gap-2 transition-all cursor-pointer active:scale-95"
            >
              <Send size={13} className="text-amber-300" />
              <span>{sending ? 'Sending to Mentor...' : 'Send Doubt to Mentor'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

