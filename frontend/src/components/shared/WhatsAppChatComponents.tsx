import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, Pause, Mic, Square, Trash2, Send, 
  Paperclip, FileText, Image as ImageIcon, CheckCheck, Check,
  Smile, Clock, Volume2, ShieldCheck, User, Reply, Edit2, Copy, X, 
  Download, ExternalLink, Maximize2, ZoomIn
} from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDisplayTime } from '../../utils/dateTimeUtils';
import { downloadFileDirectly as downloadRemoteOrLocal } from '../../utils/downloadHelper';

/* ─── QUICK EMOJIS ────────────────────────────────────────────────── */
export const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

/* ─── FILE DOWNLOAD HELPER ────────────────────────────────────────── */
export const downloadFileDirectly = (fileName: string, fileData: string) => {
  if (!fileData) {
    toast.error('Download link not available.');
    return;
  }
  if (fileData.startsWith('http://') || fileData.startsWith('https://') || fileData.startsWith('/')) {
    downloadRemoteOrLocal(fileData, fileName || 'attachment');
    return;
  }
  try {
    const link = document.createElement('a');
    link.href = fileData;
    link.download = fileName || 'attachment';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Downloading ${fileName || 'attachment'}...`);
  } catch (err) {
    console.error('Direct download failed, opening in new tab', err);
    window.open(fileData, '_blank');
  }
};

/* ─── IMAGE LIGHTBOX MODAL ────────────────────────────────────────── */
export const ImageLightboxModal: React.FC<{
  imageUrl: string;
  onClose: () => void;
}> = ({ imageUrl, onClose }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div 
      className="fixed inset-0 z-[999999] bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-fade-in select-none"
      onClick={onClose}
    >
      {/* Top action bar */}
      <div 
        className="absolute top-4 right-4 flex items-center gap-2 bg-stone-900/80 border border-white/20 rounded-2xl p-1.5 px-3 text-white z-10 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => downloadFileDirectly('image_attachment.jpg', imageUrl)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0052FF] hover:bg-[#0043d9] text-white font-bold text-xs transition-colors cursor-pointer"
          title="Download Image"
        >
          <Download size={14} />
          <span>Download</span>
        </button>

        <a
          href={imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="p-1.5 rounded-xl text-stone-300 hover:text-white hover:bg-white/10 transition-colors"
          title="Open in New Tab"
        >
          <ExternalLink size={16} />
        </a>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-xl text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          title="Close (Esc)"
        >
          <X size={18} />
        </button>
      </div>

      {/* Image Preview */}
      <div 
        className="max-w-4xl max-h-[85vh] overflow-hidden rounded-2xl shadow-2xl border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <img 
          src={imageUrl} 
          alt="Enlarged Attachment" 
          className="max-w-full max-h-[85vh] object-contain select-none"
        />
      </div>
    </div>
  );
};

/* ─── VOICE NOTE AUDIO PLAYER (WARM THEME) ────────────────────────── */
interface VoiceNotePlayerProps {
  src: string;
  durationLabel?: string;
  isMe?: boolean;
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({ src, durationLabel, isMe }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(src);
    audioRef.current = audio;

    audio.onloadedmetadata = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    audio.ontimeupdate = () => {
      if (audio.duration) {
        setProgress((audio.currentTime / audio.duration) * 100);
        setCurrentTime(audio.currentTime);
      }
    };

    audio.onended = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    return () => {
      audio.pause();
      audio.src = '';
    };
  }, [src]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const toggleSpeed = () => {
    const nextRate = playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const formatSec = (sec: number) => {
    if (!sec || isNaN(sec)) return durationLabel || '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className={`flex items-center gap-2.5 p-2 px-3 rounded-2xl w-60 sm:w-68 select-none ${
      isMe 
        ? 'bg-[#dbeafe]/80 text-[#0f172a] border border-blue-200/60' 
        : 'bg-slate-100 text-slate-900 border border-slate-200'
    }`}>
      {/* Play/Pause Button */}
      <button
        type="button"
        onClick={togglePlay}
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-xs cursor-pointer transition-transform active:scale-95 bg-[#0052FF] hover:bg-[#0043d9] text-white"
      >
        {isPlaying ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
      </button>

      {/* Waveform Bar & Progress */}
      <div className="flex-1 space-y-1">
        <div 
          onClick={(e) => {
            if (!audioRef.current || !duration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const clickPos = (e.clientX - rect.left) / rect.width;
            audioRef.current.currentTime = clickPos * duration;
          }}
          className="h-2 bg-slate-200 rounded-full overflow-hidden cursor-pointer relative"
        >
          <div 
            className="h-full transition-all duration-100 bg-[#0052FF]"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10px] text-[#1e293b] font-mono">
          <span>{isPlaying ? formatSec(currentTime) : (durationLabel || formatSec(duration))}</span>
          <button
            type="button"
            onClick={toggleSpeed}
            className="hover:underline font-bold px-1 rounded hover:bg-black/5"
          >
            {playbackRate}x
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── VOICE NOTE RECORDER (WARM THEME) ────────────────────────────── */
interface VoiceNoteRecorderProps {
  onSendVoiceNote: (audioBase64: string, durationStr: string) => void;
  onCancel: () => void;
}

export const VoiceNoteRecorder: React.FC<VoiceNoteRecorderProps> = ({ onSendVoiceNote, onCancel }) => {
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then((s) => {
        stream = s;
        const mr = new MediaRecorder(s);
        mediaRecorderRef.current = mr;
        audioChunksRef.current = [];

        mr.ondataavailable = (e) => {
          if (e.data.size > 0) {
            audioChunksRef.current.push(e.data);
          }
        };

        mr.start();
        timerRef.current = setInterval(() => {
          setRecordingSec((prev) => prev + 1);
        }, 1000);
      })
      .catch((err) => {
        console.error('Microphone access denied:', err);
        toast.error('Microphone permission required to record voice message.');
        onCancel();
      });

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const handleFinishAndSend = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;

    const mr = mediaRecorderRef.current;
    mr.onstop = () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Audio = reader.result as string;
        const m = Math.floor(recordingSec / 60);
        const s = Math.floor(recordingSec % 60);
        const durationStr = `${m}:${s < 10 ? '0' : ''}${s}`;
        onSendVoiceNote(base64Audio, durationStr);
      };
      reader.readAsDataURL(audioBlob);
    };

    mr.stop();
  };

  const m = Math.floor(recordingSec / 60);
  const s = Math.floor(recordingSec % 60);
  const timerFormatted = `${m}:${s < 10 ? '0' : ''}${s}`;

  return (
    <div className="flex items-center justify-between w-full p-2 px-4 rounded-2xl bg-[#f1f5f9] border border-[#cbd5e1] text-[#0f172a] shadow-xs animate-fade-in">
      <div className="flex items-center gap-3">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600"></span>
        </span>
        <span className="font-mono font-bold text-xs text-rose-700">
          Recording Voice Note: {timerFormatted}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="p-2 rounded-xl bg-white hover:bg-rose-50 text-stone-600 hover:text-rose-700 border border-stone-200 transition-all cursor-pointer"
          title="Cancel Recording"
        >
          <Trash2 size={15} />
        </button>

        <button
          type="button"
          onClick={handleFinishAndSend}
          className="px-4 py-2 rounded-xl bg-[#0052FF] hover:bg-[#0043d9] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
        >
          <Send size={13} />
          <span>Send Voice Note</span>
        </button>
      </div>
    </div>
  );
};

/* ─── MESSAGE CONTENT PARSER & RENDERER (LIGHT BROWN THEME + LIGHTBOX) ─ */
export const renderMessageContent = (
  content: string, 
  isMe?: boolean,
  onOpenImage?: (url: string) => void
) => {
  if (!content) return null;

  // Quoted reply: [REPLY_TO:<quoted_text>]:<actual_text>
  let replyPart: string | null = null;
  let mainContent = content;

  if (content.startsWith('[REPLY_TO:') && content.includes(']:')) {
    const endIdx = content.indexOf(']:');
    replyPart = content.slice(10, endIdx);
    mainContent = content.slice(endIdx + 2);
  }

  // Clean [Mentor Support]: or [AI Assistant]: tags from main text if present
  if (mainContent.startsWith('[Mentor Support]:')) {
    mainContent = mainContent.replace('[Mentor Support]:', '').trim();
  } else if (mainContent.startsWith('[AI Assistant]:')) {
    mainContent = mainContent.replace('[AI Assistant]:', '').trim();
  }

  return (
    <div className="space-y-1.5">
      {replyPart && (
        <div className={`p-2 px-3 rounded-lg border-l-4 text-[11px] mb-1 font-medium ${
          isMe 
            ? 'bg-[#dbeafe]/70 border-[#0052FF] text-[#0f172a]' 
            : 'bg-slate-100 border-[#0052FF] text-[#0f172a]'
        }`}>
          <div className="flex items-center gap-1 font-bold text-[10px] text-[#0052FF] mb-0.5">
            <Reply size={10} />
            <span>Quoted Message</span>
          </div>
          <p className="line-clamp-2 italic">{replyPart}</p>
        </div>
      )}

      {/* 0. Video Doubt format */}
      {mainContent.includes('[DOUBT @') ? (
        (() => {
          const lines = mainContent.split('\n');
          const headerLine = lines[0];
          const rest = lines.slice(1).join('\n');
          return (
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-bold">
                <Clock size={11} className="text-amber-800" />
                <span>{headerLine.replace('⏱️', '').replace('[DOUBT @', 'Doubt @').replace(']', '').trim()}</span>
              </div>
              <p className="whitespace-pre-wrap leading-relaxed text-xs sm:text-[13px] font-normal break-words text-[#0f172a]">
                {rest}
              </p>
            </div>
          );
        })()
      ) : mainContent.startsWith('[VOICE_NOTE]:') ? (
        (() => {
          const raw = mainContent.replace('[VOICE_NOTE]:', '');
          const [audioSrc, durationPart] = raw.split('|duration:');
          return <VoiceNotePlayer src={audioSrc} durationLabel={durationPart} isMe={isMe} />;
        })()
      ) : mainContent.startsWith('[IMAGE]:') ? (
        (() => {
          const imgUrl = mainContent.replace('[IMAGE]:', '');
          return (
            <div className="relative group/img rounded-xl overflow-hidden max-w-xs border border-[#cbd5e1] my-1 shadow-2xs">
              <img 
                src={imgUrl} 
                alt="Shared Attachment" 
                className="w-full h-auto object-cover max-h-64 cursor-pointer hover:scale-102 transition-transform duration-200" 
                onClick={() => onOpenImage && onOpenImage(imgUrl)}
              />
              {/* Click to open overlay */}
              <div 
                onClick={() => onOpenImage && onOpenImage(imgUrl)}
                className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white font-bold text-xs cursor-pointer backdrop-blur-[1px]"
              >
                <ZoomIn size={16} />
                <span>View Full Size</span>
              </div>
            </div>
          );
        })()
      ) : mainContent.startsWith('[FILE]:') ? (
        (() => {
          const raw = mainContent.replace('[FILE]:', '');
          const [fileName, fileData] = raw.split('|data:');
          return (
            <div 
              onClick={() => downloadFileDirectly(fileName, fileData)}
              className="inline-flex items-center gap-2.5 p-2.5 px-3 rounded-xl bg-white/90 hover:bg-white border border-[#cbd5e1] text-[#0f172a] text-xs font-bold transition-all shadow-2xs cursor-pointer group"
              title="Click to Download File"
            >
              <div className="w-8 h-8 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] flex items-center justify-center text-[#0052FF] group-hover:scale-105 transition-transform">
                <FileText size={17} />
              </div>
              <div className="flex flex-col text-left pr-2">
                <span className="truncate max-w-[200px] text-[12px] group-hover:text-[#0052FF] transition-colors">
                  {fileName || 'Attached Document'}
                </span>
                <span className="text-[10px] text-[#0052FF] font-semibold flex items-center gap-1">
                  <Download size={10} />
                  <span>Click to Download</span>
                </span>
              </div>
            </div>
          );
        })()
      ) : (
        <p className="whitespace-pre-wrap leading-relaxed text-xs sm:text-[13px] font-normal break-words text-[#0f172a]">
          {mainContent}
        </p>
      )}
    </div>
  );
};

/* ─── WHATSAPP DATE DIVIDER ───────────────────────────────────────── */
export const WhatsAppDateDivider: React.FC<{ dateStr: string }> = ({ dateStr }) => {
  const d = new Date(dateStr);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();

  let label = d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  if (isToday) label = 'TODAY';
  else if (isYesterday) label = 'YESTERDAY';

  return (
    <div className="flex justify-center my-3 select-none">
      <span className="px-3.5 py-1 rounded-full bg-white/95 shadow-2xs border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">
        {label}
      </span>
    </div>
  );
};

/* ─── WHATSAPP MESSAGE BUBBLE (LIGHT BROWN PALETTE + MENTOR LABELS) ─ */
interface WhatsAppMessageBubbleProps {
  id: number | string;
  isMe: boolean;
  senderName: string;
  senderRole?: string;
  content: string;
  createdAt: string;
  isEdited?: boolean;
  isRead?: boolean;
  reactions?: Record<string, number[]>;
  currentUserId?: number;
  onReply?: (sender: string, text: string) => void;
  onEdit?: (id: number | string, currentText: string) => void;
  onDelete?: (id: number | string) => void;
  onReact?: (id: number | string, emoji: string) => void;
  canEditDelete?: boolean;
}

export const WhatsAppMessageBubble: React.FC<WhatsAppMessageBubbleProps> = ({
  id,
  isMe,
  senderName,
  senderRole,
  content,
  createdAt,
  isEdited,
  isRead,
  reactions,
  currentUserId,
  onReply,
  onEdit,
  onDelete,
  onReact,
  canEditDelete,
}) => {
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [activeLightboxImg, setActiveLightboxImg] = useState<string | null>(null);

  // Automated bot / mentor support message check
  const isBot = content.includes('[Mentor Support]') || 
                content.includes('within 24 hours') || 
                content.includes('[AI Assistant]') || 
                senderRole === 'AI_BOT';

  // Determine Clean Display Name and Badge:
  // In student login, any admin, staff or super admin is cleanly shown as "Mentor"
  let displaySenderName = isMe ? 'You' : senderName;
  let isPrivilegedStaff = false;

  if (!isMe && (senderRole === 'SUPER_ADMIN' || senderRole === 'ADMIN' || senderRole === 'STAFF')) {
    displaySenderName = 'Mentor';
    isPrivilegedStaff = true;
  }

  // Calculate clean text without tags for copying/editing
  let cleanText = content;
  if (content.startsWith('[REPLY_TO:') && content.includes(']:')) {
    cleanText = content.slice(content.indexOf(']:') + 2);
  }
  if (cleanText.startsWith('[Mentor Support]:')) {
    cleanText = cleanText.replace('[Mentor Support]:', '').trim();
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(cleanText);
    toast.success('Message copied to clipboard');
  };

  const timeFormatted = formatDisplayTime(createdAt);

  return (
    <>
      {activeLightboxImg && (
        <ImageLightboxModal 
          imageUrl={activeLightboxImg} 
          onClose={() => setActiveLightboxImg(null)} 
        />
      )}

      <div className={`group relative flex flex-col mb-2 ${isMe ? 'items-end' : 'items-start'}`}>
        {/* Floating Action Menu on hover */}
        <div className={`absolute top-0 z-20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-white border border-slate-200 rounded-full shadow-md px-1.5 py-0.5 ${
          isMe ? 'right-0 -translate-y-6' : 'left-0 -translate-y-6'
        }`}>
          {/* Emoji reaction button */}
          {onReact && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowReactionPicker(!showReactionPicker)}
                className="p-1 text-slate-500 hover:text-amber-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                title="React"
              >
                <Smile size={13} />
              </button>

              {/* Quick Emoji Picker Bar */}
              {showReactionPicker && (
                <div 
                  className="absolute bottom-full left-0 mb-1 z-30 flex items-center gap-1 bg-white border border-slate-200 rounded-full p-1 shadow-lg animate-scale-in"
                  onMouseLeave={() => setShowReactionPicker(false)}
                >
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        onReact(id, emoji);
                        setShowReactionPicker(false);
                      }}
                      className="hover:scale-125 transition-transform text-base p-1 rounded-full hover:bg-slate-100 cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Reply */}
          {onReply && (
            <button
              type="button"
              onClick={() => onReply(displaySenderName, cleanText)}
              className="p-1 text-slate-500 hover:text-[#0052FF] rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              title="Reply"
            >
              <Reply size={13} />
            </button>
          )}

          {/* Copy */}
          <button
            type="button"
            onClick={handleCopy}
            className="p-1 text-slate-500 hover:text-[#0052FF] rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            title="Copy Text"
          >
            <Copy size={12} />
          </button>

          {/* Edit */}
          {canEditDelete && onEdit && !content.startsWith('[VOICE_NOTE]:') && !isBot && (
            <button
              type="button"
              onClick={() => onEdit(id, cleanText)}
              className="p-1 text-slate-500 hover:text-[#0052FF] rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              title="Edit Message"
            >
              <Edit2 size={12} />
            </button>
          )}

          {/* Delete */}
          {canEditDelete && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(id)}
              className="p-1 text-slate-500 hover:text-rose-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              title="Delete Message"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>

        {/* Message Bubble (LMS Modern Theme - Ice Blue & Crisp White) */}
        <div 
          className={`relative max-w-[88%] sm:max-w-[78%] md:max-w-[68%] px-3.5 py-2.5 rounded-2xl shadow-2xs transition-all ${
            isBot
              ? 'bg-[#f8fafc] border border-slate-200 text-[#0f172a] rounded-tl-none shadow-2xs'
              : isMe
              ? 'bg-[#eff6ff] text-[#0f172a] border border-[#bfdbfe] rounded-tr-none shadow-xs'
              : 'bg-white text-[#0f172a] border border-slate-200/90 rounded-tl-none shadow-2xs'
          }`}
        >
          {/* Sender Name & Role */}
          <div className="flex items-center gap-1.5 mb-1 select-none">
            {isBot ? (
              <span className="flex items-center gap-1.5 text-[11px] font-black text-[#0052FF]">
                <ShieldCheck size={14} className="text-[#0052FF]" />
                <span>Mentor Support</span>
                <span className="px-1.5 py-0.2 rounded-md bg-[#0052FF]/15 text-[#1e293b] text-[9px] font-bold">
                  Automated
                </span>
              </span>
            ) : (
              <>
                <span className={`text-[11px] font-extrabold ${
                  isMe ? 'text-[#1e293b]' : isPrivilegedStaff ? 'text-[#0052FF]' : 'text-blue-800'
                }`}>
                  {displaySenderName}
                </span>
                {isPrivilegedStaff && (
                  <span className="px-1.5 py-0.2 rounded-md bg-[#0052FF] text-white text-[9px] font-bold tracking-wide">
                    Mentor
                  </span>
                )}
              </>
            )}
          </div>

          {/* Body Content */}
          <div className="text-[#0f172a]">
            {renderMessageContent(content, isMe, (url) => setActiveLightboxImg(url))}
          </div>

          {/* Footer: Time + Edited Indicator + Ticks */}
          <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-[#0052FF]/80 font-mono select-none">
            {isEdited && (
              <span className="text-[9px] italic text-stone-400 mr-0.5">(edited)</span>
            )}
            <span>{timeFormatted}</span>
            {isMe && (
              <span 
                className={isRead ? "text-[#34B7F1] flex items-center" : "text-stone-400 flex items-center"} 
                title={isRead ? "Read (Seen)" : "Delivered (Unread)"}
              >
                <CheckCheck size={14} strokeWidth={isRead ? 2.5 : 1.8} />
              </span>
            )}
          </div>

          {/* Emoji Reactions Pill at bottom right */}
          {reactions && Object.keys(reactions).length > 0 && (
            <div className="absolute -bottom-2.5 right-2 flex items-center gap-0.5 bg-white border border-[#cbd5e1] rounded-full px-1.5 py-0.5 shadow-2xs text-[11px]">
              {Object.entries(reactions).map(([emoji, userIds]) => (
                <span 
                  key={emoji}
                  onClick={() => onReact && onReact(id, emoji)}
                  className={`cursor-pointer hover:scale-110 transition-transform ${
                    currentUserId && userIds.includes(currentUserId) ? 'font-bold' : ''
                  }`}
                  title={`${userIds.length} reaction(s)`}
                >
                  {emoji} {userIds.length > 1 ? <span className="text-[9px] font-mono font-bold text-stone-600">{userIds.length}</span> : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

/* ─── WHATSAPP REPLY PREVIEW BAR (WARM THEME) ─────────────────────── */
export const WhatsAppReplyBar: React.FC<{
  sender: string;
  text: string;
  onCancel: () => void;
}> = ({ sender, text, onCancel }) => (
  <div className="flex items-center justify-between p-2.5 px-3.5 bg-[#f8fafc] border-l-4 border-[#0052FF] rounded-xl mb-2 text-xs shadow-2xs animate-fade-in select-none">
    <div className="min-w-0 pr-2">
      <div className="flex items-center gap-1.5 font-bold text-[#0052FF] text-[11px]">
        <Reply size={12} />
        <span>Replying to {sender}</span>
      </div>
      <p className="line-clamp-1 text-stone-600 italic text-[11px] mt-0.5">{text}</p>
    </div>
    <button
      type="button"
      onClick={onCancel}
      className="p-1 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-200 transition-colors cursor-pointer"
    >
      <X size={15} />
    </button>
  </div>
);

/* ─── WHATSAPP EDIT BAR (WARM THEME) ──────────────────────────────── */
export const WhatsAppEditBar: React.FC<{
  onCancel: () => void;
}> = ({ onCancel }) => (
  <div className="flex items-center justify-between p-2 px-3.5 bg-[#f1f5f9] border-l-4 border-[#0052FF] rounded-xl mb-2 text-xs shadow-2xs animate-fade-in select-none">
    <div className="flex items-center gap-1.5 font-bold text-[#0052FF] text-[11px]">
      <Edit2 size={12} />
      <span>Editing message</span>
    </div>
    <button
      type="button"
      onClick={onCancel}
      className="p-1 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-200 transition-colors cursor-pointer"
    >
      <X size={15} />
    </button>
  </div>
);
