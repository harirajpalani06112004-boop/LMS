import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import type { RootState } from '../../store';
import api from '../../services/api';
import { useWebRTC } from './hooks/useWebRTC';
import {
  Mic, MicOff, Video, VideoOff, Monitor, Hand,
  MessageSquare, Users, PhoneOff, ShieldCheck,
  Copy, Check, AlertCircle, Volume2, VolumeX, X, Send,
  UserCheck, UserX, Clock, Shield, Share2,
  PenTool, Eraser, Trash2, Download, Sliders, Radio,
  Pin, PinOff, ExternalLink, PauseCircle, PlayCircle,
  Bluetooth, Headphones, Smile, ThumbsUp, Flame, Heart, Layers, Sparkles,
  MoreVertical
} from 'lucide-react';

/* ─── Video Tile Component (Exact Student Cashmere / Oatmeal UI) ─── */
interface VideoTileProps {
  stream?: MediaStream | null;
  name: string;
  role?: string;
  isSelf?: boolean;
  isHost?: boolean;
  isMuted?: boolean;
  isVideoOff?: boolean;
  isSpeaking?: boolean;
  isHandRaised?: boolean;
  isHold?: boolean;
  isSpeakerMuted?: boolean;
  isPinned?: boolean;
  onPin?: () => void;
  onMutePeer?: () => void;
  onTogglePeerMic?: () => void;
  onEjectPeer?: () => void;
  canManage?: boolean;
}

const VideoTile: React.FC<VideoTileProps> = ({
  stream,
  name,
  role,
  isSelf = false,
  isHost = false,
  isMuted = false,
  isVideoOff = false,
  isSpeaking = false,
  isHandRaised = false,
  isHold = false,
  isSpeakerMuted = false,
  isPinned = false,
  onPin,
  onMutePeer,
  onTogglePeerMic,
  onEjectPeer,
  canManage = false,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
      videoRef.current.play().catch(() => {});
    }
  }, [stream, isVideoOff]);

  useEffect(() => {
    if (audioRef.current && stream && !isSelf) {
      if (audioRef.current.srcObject !== stream) {
        audioRef.current.srcObject = stream;
      }
      audioRef.current.play().catch(() => {
        const unlockAudio = () => {
          if (audioRef.current) {
            audioRef.current.play().catch(() => {});
          }
          window.removeEventListener('click', unlockAudio);
          window.removeEventListener('touchstart', unlockAudio);
        };
        window.addEventListener('click', unlockAudio, { once: true });
        window.addEventListener('touchstart', unlockAudio, { once: true });
      });
    }
  }, [stream, isSelf]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = Boolean(isMuted || isSpeakerMuted);
    }
  }, [isMuted, isSpeakerMuted]);

  const cleanName = (name && name !== 'Mentor' && name !== 'Course Mentor' && name !== 'Participant') ? name.trim() : '';
  const displayName = cleanName || (isHost ? 'Host' : 'Participant');
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n: string) => n[0].toUpperCase())
    .join('') || (isHost ? 'H' : 'HC');

  const videoTrack = stream?.getVideoTracks()[0];
  const hasLiveVideo = Boolean(
    stream &&
    videoTrack &&
    videoTrack.readyState === 'live' &&
    videoTrack.enabled &&
    !isVideoOff
  );

  return (
    <div
      className={`group relative w-full h-full min-h-[140px] sm:min-h-[160px] md:min-h-[180px] bg-[#f5f2eb] dark:bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center transition-all duration-200 border ${
        isSpeaking
          ? 'border-[#8C6D52] ring-2 ring-[#8C6D52]/60 shadow-lg shadow-[#8C6D52]/20'
          : isPinned
          ? 'border-amber-400/80 ring-2 ring-amber-400/40 shadow-md'
          : 'border-[#ede8df] dark:border-white/10 shadow-xs'
      }`}
    >
      {/* ── Top-Right Hover Controls (Pin & 3-Dots Host Action Menu) ── */}
      <div className="absolute top-2 right-2 flex items-center space-x-1 z-30 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
        {onPin && (
          <button
            onClick={onPin}
            title={isPinned ? 'Unpin participant' : 'Pin participant'}
            className={`p-1.5 rounded-lg shadow-sm backdrop-blur-md transition cursor-pointer ${
              isPinned
                ? 'bg-[#8C6D52] text-white'
                : 'bg-slate-900/75 hover:bg-slate-900 text-white/90'
            }`}
          >
            {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
          </button>
        )}

        {canManage && !isSelf && (onTogglePeerMic || onEjectPeer) && (
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              title="Participant Actions"
              className="p-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-white/90 shadow-sm backdrop-blur-md transition cursor-pointer"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>

            {showMenu && (
              <div className="absolute right-0 top-8 w-44 bg-slate-900/95 backdrop-blur-md border border-white/10 rounded-xl p-1 shadow-2xl z-50 text-xs space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                {onTogglePeerMic && (
                  <button
                    onClick={() => {
                      onTogglePeerMic();
                      setShowMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-white flex items-center space-x-2 transition cursor-pointer"
                  >
                    {isMuted ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5 text-amber-400" />}
                    <span>{isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                  </button>
                )}
                {onEjectPeer && (
                  <button
                    onClick={() => {
                      onEjectPeer();
                      setShowMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 flex items-center space-x-2 transition cursor-pointer"
                  >
                    <UserX className="w-3.5 h-3.5 text-rose-400" />
                    <span>Remove from Call</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Remote Audio Track: Dedicated audio element ensures voice is never killed when video is off */}
      {!isSelf && stream && (
        <audio
          ref={audioRef}
          autoPlay
          playsInline
          muted={Boolean(isMuted || isSpeakerMuted)}
        />
      )}

      {/* Video Stream Element: 100% unobstructed, face is never obscured */}
      {hasLiveVideo && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={true}
          className="w-full h-full object-cover relative z-10"
        />
      )}

      {/* Centered Clean Avatar when Camera Inactive */}
      {!hasLiveVideo && (
        <div className="flex flex-col items-center justify-center space-y-2 sm:space-y-3 bg-[#faf8f5] dark:bg-slate-900 w-full h-full">
          <div
            className={`w-14 h-14 sm:w-20 sm:h-20 rounded-full flex items-center justify-center text-lg sm:text-xl font-bold shadow-sm transition ${
              isSpeaking
                ? 'bg-emerald-100 text-emerald-700 ring-4 ring-emerald-400/50 animate-pulse'
                : 'bg-white border-2 border-[#ede8df] text-[#8C6D52]'
            }`}
          >
            {initials || 'HC'}
          </div>
          <div className="flex items-center space-x-1.5 max-w-[85%] px-2">
            <span className="text-[11px] sm:text-xs text-[#7c776e] font-medium tracking-wide truncate">
              {displayName}
            </span>
            {isHost && (
              <span className="px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold tracking-wider bg-[#8C6D52] text-white uppercase shrink-0 shadow-2xs">
                HOST
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── Sleek Bottom Glass Control Bar (Never Obstructs Video Surface) ── */}
      <div className="absolute bottom-2 left-2 right-2 sm:bottom-2.5 sm:left-2.5 sm:right-2.5 flex items-center justify-between gap-1.5 pointer-events-none z-20">
        {/* Name and ON HOLD Indicator */}
        <div className="px-2.5 py-1 rounded-xl bg-slate-900/85 backdrop-blur-md text-white text-[11px] sm:text-xs font-medium flex items-center space-x-1.5 border border-white/10 shadow-sm max-w-[75%] truncate">
          <span className="truncate">{displayName}</span>
          {isSelf && (
            <span className="text-amber-300 text-[9px] sm:text-[10px] font-bold tracking-wider shrink-0">(You)</span>
          )}
          {isHost && (
            <span className="px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold tracking-wider bg-[#8C6D52] text-white uppercase shrink-0 shadow-2xs">
              HOST
            </span>
          )}
          {Boolean(isHold || (isSelf && isHold)) && (
            <span className="px-1.5 py-0.2 rounded-md text-[8px] sm:text-[9px] font-bold tracking-wider bg-amber-500 text-white animate-pulse shrink-0">
              ON HOLD
            </span>
          )}
        </div>

        {/* Status Badges: Clean, Single Indicator (No arcade button clutter) */}
        <div className="flex items-center space-x-1">
          {isHandRaised && (
            <div
              title="Hand Raised"
              className="p-1 rounded-lg bg-amber-500 text-white shadow-xs animate-bounce"
            >
              <Hand className="w-3 h-3" />
            </div>
          )}

          {isMuted ? (
            <div
              title="Microphone Muted"
              className="p-1 rounded-lg bg-rose-600/90 text-white shadow-xs"
            >
              <MicOff className="w-3 h-3" />
            </div>
          ) : isSpeaking ? (
            <div
              title="Speaking"
              className="p-1 rounded-lg bg-emerald-500 text-white ring-2 ring-emerald-300 animate-pulse shadow-xs"
            >
              <Volume2 className="w-3 h-3" />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

/* ─── Main MeetRoom Component (With Waiting Room & Admission Control) ─── */
export const MeetRoom: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useSelector((state: RootState) => state.auth);

  // Verification & Room states
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sessionData, setSessionData] = useState<any>(null);
  const [isJoined, setIsJoined] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [meetingDuration, setMeetingDuration] = useState(0);

  // Pre-join Lobby states
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioInput, setSelectedAudioInput] = useState<string>('');
  const [selectedVideoInput, setSelectedVideoInput] = useState<string>('');
  const [lobbyAudioEnabled, setLobbyAudioEnabled] = useState(true);
  const [lobbyVideoEnabled, setLobbyVideoEnabled] = useState(true);
  const [lobbyStream, setLobbyStream] = useState<MediaStream | null>(null);
  const [dismissInsecureNotice, setDismissInsecureNotice] = useState(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem('dismiss_insecure_notice') === 'true';
  });
  const lobbyVideoRef = useRef<HTMLVideoElement | null>(null);

  // In-Call UI Drawers
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'chat' | 'participants'>('none');
  const [chatInput, setChatInput] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [showEndModal, setShowEndModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [pinnedPeerId, setPinnedPeerId] = useState<string | 'self' | null>(null);

  // ── Call on Hold Feature ──
  const [isOnHold, setIsOnHold] = useState(false);
  const preHoldAudioRef = useRef(true);
  const preHoldVideoRef = useRef(true);
  const autoHoldTriggeredRef = useRef(false);
  const broadcastHoldStateRef = useRef<(isHold: boolean) => void>(() => {});
  const [showAudioDeviceMenu, setShowAudioDeviceMenu] = useState(false);

  const toggleCallHold = () => {
    if (!isOnHold) {
      preHoldAudioRef.current = audioEnabled;
      preHoldVideoRef.current = videoEnabled;
      if (audioEnabled) toggleAudio();
      if (videoEnabled) toggleVideo();
      setIsOnHold(true);
      broadcastHoldStateRef.current(true);
      toast('Call placed on hold');
    } else {
      if (preHoldAudioRef.current && !audioEnabled) toggleAudio();
      if (preHoldVideoRef.current && !videoEnabled) toggleVideo();
      setIsOnHold(false);
      autoHoldTriggeredRef.current = false;
      broadcastHoldStateRef.current(false);
      toast.success('Call resumed');
    }
  };
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // ── Floating Reactions ──
  const [showReactionsPicker, setShowReactionsPicker] = useState(false);

  // Guest Knock Mode (For unauthenticated / external attendees)
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [publicInfo, setPublicInfo] = useState<any>(null);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestSubmitting, setGuestSubmitting] = useState(false);

  // 1. Verify Access on Mount (Public Access with Host Admission Gate)
  useEffect(() => {
    let isMounted = true;
    const verifyAccess = async () => {
      try {
        setLoading(true);
        setErrorMsg(null);

        // A. If an authenticated user is logged in, try direct join
        if (user) {
          try {
            const res = await api.post(`meet/room/${roomId}/join`);
            if (!isMounted) return;
            setSessionData(res.data);
            return;
          } catch (joinErr: any) {
            const joinMsg = joinErr.response?.data?.message || '';
            if (joinMsg.includes('scheduled for') || joinMsg.includes('starts in') || joinMsg.includes('ended') || joinMsg.includes('completed')) {
              if (!isMounted) return;
              setErrorMsg(joinMsg);
              return;
            }
            console.log('Logged-in user not pre-enrolled, requesting public knock...');
          }
        }

        // B. Unauthenticated visitor or external guest: fetch public meeting info
        const pubRes = await api.get(`meet/room/${roomId}/public-info/`);
        if (!isMounted) return;
        setPublicInfo(pubRes.data);
        setIsGuestMode(true);
        if (user) {
          const uName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email || '';
          setGuestName(uName);
          setGuestEmail(user.email || '');
        }
      } catch (err: any) {
        if (!isMounted) return;
        const msg = err.response?.data?.message || 'Meeting room not found or session has ended.';
        setErrorMsg(msg);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    if (roomId) {
      verifyAccess();
    }
    return () => {
      isMounted = false;
    };
  }, [roomId, user]);

  const handleGuestKnockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !guestEmail.trim()) {
      alert('Please enter your name and email to join.');
      return;
    }
    try {
      setGuestSubmitting(true);
      const res = await api.post(`meet/room/${roomId}/guest-knock/`, {
        name: guestName.trim(),
        email: guestEmail.trim(),
      });
      setSessionData(res.data);
      setIsGuestMode(false);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to knock for admission.');
    } finally {
      setGuestSubmitting(false);
    }
  };

  // 2. Pre-Join Device Enumeration & Local Preview (Strict Zero-Leak Camera Management)
  const lobbyStreamRef = useRef<MediaStream | null>(null);

  const stopLobbyStream = useCallback(() => {
    if (lobbyStreamRef.current) {
      lobbyStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      lobbyStreamRef.current = null;
    }
    if (lobbyVideoRef.current) {
      lobbyVideoRef.current.srcObject = null;
    }
    setLobbyStream(null);
  }, []);

  useEffect(() => {
    if (isJoined) {
      // Once meeting joined, immediately destroy lobby preview stream so camera hardware is never held
      stopLobbyStream();
      return;
    }

    if (!sessionData) return;

    let isCancelled = false;

    const initLobbyMedia = async () => {
      try {
        if (!navigator?.mediaDevices) return;

        // Clean up previous lobby stream before creating a new one
        if (lobbyStreamRef.current) {
          lobbyStreamRef.current.getTracks().forEach((t) => {
            try { t.stop(); } catch {}
          });
          lobbyStreamRef.current = null;
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const mics = devices.filter((d) => d.kind === 'audioinput');
        const cams = devices.filter((d) => d.kind === 'videoinput');
        setAudioDevices(mics);
        setVideoDevices(cams);

        const audioOpts: any = selectedAudioInput
          ? { deviceId: { ideal: selectedAudioInput }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

        const videoOpts: any = selectedVideoInput
          ? { deviceId: { ideal: selectedVideoInput }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : cams[0]
          ? { deviceId: { ideal: cams[0].deviceId }, width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }
          : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } };

        let previewStream: MediaStream | null = null;
        try {
          previewStream = await navigator.mediaDevices.getUserMedia({
            audio: audioOpts,
            video: lobbyVideoEnabled ? videoOpts : false,
          });
        } catch {
          try {
            previewStream = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: lobbyVideoEnabled ? { facingMode: 'user' } : false,
            });
          } catch {
            previewStream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
          }
        }

        if (isCancelled) {
          if (previewStream) {
            previewStream.getTracks().forEach((t) => {
              try { t.stop(); } catch {}
            });
          }
          return;
        }

        if (previewStream) {
          previewStream.getAudioTracks().forEach((t) => {
            t.enabled = lobbyAudioEnabled;
          });
          lobbyStreamRef.current = previewStream;
          setLobbyStream(previewStream);
          if (lobbyVideoRef.current && lobbyVideoEnabled) {
            lobbyVideoRef.current.srcObject = previewStream;
          }
        }
      } catch (e) {
        console.warn('Lobby camera/mic notice:', e);
      }
    };

    initLobbyMedia();

    return () => {
      isCancelled = true;
      if (lobbyStreamRef.current) {
        lobbyStreamRef.current.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        lobbyStreamRef.current = null;
      }
    };
  }, [isJoined, sessionData, selectedAudioInput, selectedVideoInput, lobbyVideoEnabled, lobbyAudioEnabled, stopLobbyStream]);

  // Toggle Lobby Video with strict hardware sensor release (turns off webcam LED indicator)
  const toggleLobbyVideo = async () => {
    const nextState = !lobbyVideoEnabled;
    setLobbyVideoEnabled(nextState);

    if (!nextState) {
      if (lobbyStreamRef.current) {
        lobbyStreamRef.current.getVideoTracks().forEach((t) => {
          try {
            t.stop();
          } catch {}
          lobbyStreamRef.current?.removeTrack(t);
        });
      }
      if (lobbyVideoRef.current) {
        lobbyVideoRef.current.srcObject = null;
      }
    } else {
      try {
        const videoOpts: any = selectedVideoInput
          ? { deviceId: { ideal: selectedVideoInput }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } };
        const newStream = await navigator.mediaDevices.getUserMedia({ video: videoOpts });
        const newTrack = newStream.getVideoTracks()[0];
        if (newTrack) {
          if (lobbyStreamRef.current) {
            lobbyStreamRef.current.addTrack(newTrack);
            if (lobbyVideoRef.current) {
              lobbyVideoRef.current.srcObject = lobbyStreamRef.current;
            }
          } else {
            lobbyStreamRef.current = newStream;
            setLobbyStream(newStream);
            if (lobbyVideoRef.current) {
              lobbyVideoRef.current.srcObject = newStream;
            }
          }
        }
      } catch (err) {
        console.warn('Could not re-enable lobby camera:', err);
      }
    }
  };

  useEffect(() => {
    if (lobbyStreamRef.current) {
      if (lobbyVideoRef.current && lobbyVideoEnabled) {
        lobbyVideoRef.current.srcObject = lobbyStreamRef.current;
      }
    }
  }, [lobbyVideoEnabled]);

  useEffect(() => {
    if (lobbyStreamRef.current) {
      lobbyStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = lobbyAudioEnabled;
      });
    }
  }, [lobbyAudioEnabled]);

  // 3. Meeting Timer
  useEffect(() => {
    if (!isJoined) return;
    const timer = setInterval(() => {
      setMeetingDuration((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isJoined]);

  // Mobile Audio Auto-Resume on User Interaction
  useEffect(() => {
    const unlockAllMobileAudio = () => {
      document.querySelectorAll('audio').forEach((el) => {
        if (el.paused) {
          el.play().catch(() => {});
        }
      });
    };
    window.addEventListener('click', unlockAllMobileAudio);
    window.addEventListener('touchstart', unlockAllMobileAudio);
    return () => {
      window.removeEventListener('click', unlockAllMobileAudio);
      window.removeEventListener('touchstart', unlockAllMobileAudio);
    };
  }, []);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(remMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(remMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // ── 1. Interactive Whiteboard State & Handlers ──
  const [isWhiteboardOpen, setIsWhiteboardOpen] = useState(false);
  const [whiteboardColor, setWhiteboardColor] = useState('#1a1d23');
  const [whiteboardSize, setWhiteboardSize] = useState(3);
  const [whiteboardEraser, setWhiteboardEraser] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const whiteboardContainerRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastCoordRef = useRef<{ x: number; y: number } | null>(null);

  // Auto-resize canvas buffer to match exact container dimensions (Prevents mouse coordinate drift)
  useEffect(() => {
    if (!isWhiteboardOpen) return;
    const canvas = canvasRef.current;
    const container = whiteboardContainerRef.current;
    if (!canvas || !container) return;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

      // Preserve existing drawings across container resize
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = canvas.width;
      tempCanvas.height = canvas.height;
      const tempCtx = tempCanvas.getContext('2d');
      const hasContent = canvas.width > 0 && canvas.height > 0;
      if (tempCtx && hasContent) {
        tempCtx.drawImage(canvas, 0, 0);
      }

      const newWidth = Math.round(rect.width * dpr);
      const newHeight = Math.round(rect.height * dpr);

      if (canvas.width !== newWidth || canvas.height !== newHeight) {
        canvas.width = newWidth;
        canvas.height = newHeight;

        const ctx = canvas.getContext('2d');
        if (ctx && tempCtx && hasContent) {
          ctx.drawImage(tempCanvas, 0, 0, tempCanvas.width, tempCanvas.height, 0, 0, newWidth, newHeight);
        }
      }
    };

    resizeCanvas();
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(container);
    return () => ro.disconnect();
  }, [isWhiteboardOpen]);

  const drawOnCanvas = useCallback(
    (x0: number, y0: number, x1: number, y1: number, color: string, size: number, isEraser = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

      ctx.beginPath();
      ctx.moveTo(x0 * w, y0 * h);
      ctx.lineTo(x1 * w, y1 * h);
      ctx.strokeStyle = isEraser ? '#fbf8f4' : color;
      ctx.lineWidth = size * (isEraser ? 4 : 1) * dpr;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    },
    []
  );

  const handleRemoteWhiteboardStroke = useCallback(
    (stroke: any) => {
      if (!isWhiteboardOpen) {
        setIsWhiteboardOpen(true);
      }
      drawOnCanvas(stroke.x0, stroke.y0, stroke.x1, stroke.y1, stroke.color, stroke.size, stroke.isEraser);
    },
    [isWhiteboardOpen, drawOnCanvas]
  );

  const handleRemoteWhiteboardClear = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  // ── 2. In-Browser Session Recording State & Handlers ──
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingRecording, setIsUploadingRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const recordingDurationRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let timer: any = null;
    if (isRecording) {
      timer = setInterval(() => {
        setRecordingDuration((d) => {
          recordingDurationRef.current = d + 1;
          return d + 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRecording]);

  // 4. WebRTC Hook Integration (With Host Admission & Auto-Reconnect)
  const isHost = Boolean(
    sessionData?.user?.is_host ||
    sessionData?.is_host ||
    sessionData?.isHost ||
    sessionData?.user?.role === 'HOST' ||
    sessionData?.user?.role === 'CO_HOST' ||
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'STAFF' ||
    (user?.role as string) === 'ADMIN' ||
    (user?.role as string) === 'MENTOR'
  );

  const {
    localStream,
    screenStream,
    peers,
    chatMessages,
    isConnected,
    isWaitingRoom,
    admissionRequests,
    audioEnabled,
    videoEnabled,
    isScreenSharing,
    isHandRaised,
    localSpeaking,
    reactions,
    sendWhiteboardDraw,
    sendWhiteboardClear,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    toggleHandRaise,
    sendChatMessage,
    hostAdmitPeer,
    hostDenyPeer,
    hostMutePeer,
    hostTogglePeerMic,
    broadcastHoldState,
    switchAudioDevice,
    sendReaction,
    isCloudflareSfuActive,
    hostEjectPeer,
    hostEndMeeting,
  } = useWebRTC({
    enabled: isJoined,
    secureRoomId: roomId || '',
    sessionId: sessionData?.session?.id,
    userId: (user as any)?.id || sessionData?.user?.id || 0,
    userName: user
      ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email
      : (sessionData?.user?.name && sessionData.user.name !== 'Mentor' && sessionData.user.name !== 'Participant')
      ? sessionData.user.name
      : guestName || (isHost ? (sessionData?.session?.hostName || 'Host') : 'Participant'),
    userEmail: user?.email || sessionData?.user?.email || guestEmail || '',
    role: user?.role || sessionData?.user?.role || 'GUEST',
    isHost,
    initialStream: lobbyStream,
    initialAudioEnabled: lobbyAudioEnabled,
    initialVideoEnabled: lobbyVideoEnabled,
    selectedAudioInput,
    selectedVideoInput,
    onMeetingEnded: (reason) => {
      alert(reason || 'Meeting ended by host.');
      handleExit();
    },
    onEjected: (reason) => {
      alert(reason || 'You were removed from this meeting.');
      handleExit();
    },
    onDenied: (reason) => {
      alert(reason || 'The host declined your admission request.');
      if (user) {
        handleExit();
      } else {
        setIsJoined(false);
        setSessionData(null);
        setIsGuestMode(true);
      }
    },
    onWhiteboardDraw: (stroke) => {
      handleRemoteWhiteboardStroke(stroke);
    },
    onWhiteboardClear: () => {
      handleRemoteWhiteboardClear();
    },
  });

  // Dynamic audio input device detection with automatic auto-switching upon insertion
  useEffect(() => {
    const handleDeviceChange = async () => {
      try {
        if (!navigator.mediaDevices?.enumerateDevices) return;
        const devs = await navigator.mediaDevices.enumerateDevices();
        const mics = devs.filter((d) => d.kind === 'audioinput');
        setAudioDevices(mics);
        const cams = devs.filter((d) => d.kind === 'videoinput');
        setVideoDevices(cams);

        if (mics.length > 0) {
          // Priority auto-switch to connected Bluetooth buds or wired headset
          const priorityDev = mics.find((d) => {
            const l = (d.label || '').toLowerCase();
            return (
              l.includes('bluetooth') ||
              l.includes('airpods') ||
              l.includes('buds') ||
              l.includes('headset') ||
              l.includes('headphone') ||
              l.includes('earphone')
            );
          }) || mics[0];

          if (priorityDev && priorityDev.deviceId && priorityDev.deviceId !== selectedAudioInput) {
            setSelectedAudioInput(priorityDev.deviceId);
            if (isJoined && switchAudioDevice) {
              await switchAudioDevice(priorityDev.deviceId);
              toast.success(`Audio auto-switched to: ${priorityDev.label || 'Connected device'}`);
            }
          }
        }
      } catch (err) {
        console.warn('devicechange error:', err);
      }
    };

    if (navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
      return () => {
        navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
      };
    }
  }, [isJoined, switchAudioDevice, selectedAudioInput]);

  const activeAudioDevice = audioDevices.find((d) => d.deviceId === selectedAudioInput) || audioDevices[0];
  const activeDeviceLabel = activeAudioDevice?.label?.toLowerCase() || '';
  const isBluetoothDevice = Boolean(
    activeDeviceLabel.includes('bluetooth') ||
    activeDeviceLabel.includes('airpods') ||
    activeDeviceLabel.includes('buds') ||
    activeDeviceLabel.includes('bt ') ||
    activeDeviceLabel.includes('hands-free')
  );
  const isHeadsetDevice = Boolean(
    !isBluetoothDevice && (
      activeDeviceLabel.includes('headset') ||
      activeDeviceLabel.includes('headphone') ||
      activeDeviceLabel.includes('earphone') ||
      activeDeviceLabel.includes('jack')
    )
  );

  broadcastHoldStateRef.current = broadcastHoldState;

  // ── Automatic Call On Hold (Strictly when an actual incoming phone call is answered on mobile) ──
  useEffect(() => {
    if (!isJoined) return;

    const isMobileDevice = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (!isMobileDevice) return;

    // Hardware microphone interruption detection (Native OS Cellular Phone Call Preemption)
    let audioTrack: MediaStreamTrack | null = null;
    const streamToWatch = localStream || lobbyStream;
    if (streamToWatch) {
      const tracks = streamToWatch.getAudioTracks();
      if (tracks.length > 0) {
        audioTrack = tracks[0];

        // Fired strictly when native phone call takes exclusive control of hardware mic
        const onTrackMute = () => {
          if (!isOnHold) {
            preHoldAudioRef.current = audioEnabled;
            preHoldVideoRef.current = videoEnabled;
            autoHoldTriggeredRef.current = true;
            if (audioEnabled) toggleAudio();
            if (videoEnabled) toggleVideo();
            setIsOnHold(true);
            broadcastHoldState(true);
          }
        };

        // Fired when native phone call disconnects and returns mic control back to browser
        const onTrackUnmute = () => {
          if (autoHoldTriggeredRef.current) {
            autoHoldTriggeredRef.current = false;
            if (preHoldAudioRef.current && !audioEnabled) toggleAudio();
            if (preHoldVideoRef.current && !videoEnabled) toggleVideo();
            setIsOnHold(false);
            broadcastHoldState(false);
            toast.success('Phone call finished - Meeting resumed');
          }
        };

        audioTrack.addEventListener('mute', onTrackMute);
        audioTrack.addEventListener('unmute', onTrackUnmute);

        return () => {
          audioTrack?.removeEventListener('mute', onTrackMute);
          audioTrack?.removeEventListener('unmute', onTrackUnmute);
        };
      }
    }
  }, [isJoined, isOnHold, audioEnabled, videoEnabled, toggleAudio, toggleVideo, localStream, lobbyStream, broadcastHoldState]);

  const localScreenVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteScreenVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenSharer = peers.find((p) => p.isScreenSharing);
  const isSomeoneSharing = Boolean(isScreenSharing || screenSharer);

  useEffect(() => {
    if (localScreenVideoRef.current && screenStream) {
      if (localScreenVideoRef.current.srcObject !== screenStream) {
        localScreenVideoRef.current.srcObject = screenStream;
      }
      localScreenVideoRef.current.play().catch(() => {});
    }
  }, [screenStream, isScreenSharing]);

  useEffect(() => {
    const remoteStream = screenSharer?.stream;
    if (remoteScreenVideoRef.current && remoteStream) {
      if (remoteScreenVideoRef.current.srcObject !== remoteStream) {
        remoteScreenVideoRef.current.srcObject = remoteStream;
      }
      remoteScreenVideoRef.current.play().catch(() => {});
    }
  }, [screenSharer?.stream, isSomeoneSharing]);

  // Track unread chats when drawer is closed
  useEffect(() => {
    if (activeDrawer !== 'chat' && chatMessages.length > 0) {
      setUnreadChatCount((c) => c + 1);
    }
    if (activeDrawer === 'chat') {
      setUnreadChatCount(0);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeDrawer]);

  // Auto-End on Scheduled End Time Expiry
  const autoEndedRef = useRef(false);
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!isJoined || !sessionData?.session?.scheduled_end_at) return;

    const interval = setInterval(() => {
      const endTime = new Date(sessionData.session.scheduled_end_at).getTime();
      const now = Date.now();
      const remainingSecs = Math.floor((endTime - now) / 1000);

      setTimeRemainingSeconds(remainingSecs);

      if (remainingSecs <= 0 && !autoEndedRef.current) {
        autoEndedRef.current = true;
        clearInterval(interval);
        if (isHost) {
          hostEndMeeting();
        } else {
          alert('This meeting session scheduled duration has ended.');
          handleExit();
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isJoined, sessionData, isHost, hostEndMeeting]);

  // Canvas interaction handlers
  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;
    if ('touches' in e && e.touches[0]) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if ('clientX' in e) {
      clientX = (e as React.MouseEvent<HTMLCanvasElement>).clientX;
      clientY = (e as React.MouseEvent<HTMLCanvasElement>).clientY;
    }
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isHost) return;
    const coords = getCanvasCoords(e);
    if (!coords) return;
    isDrawingRef.current = true;
    lastCoordRef.current = coords;
  };

  const drawMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isHost || !isDrawingRef.current || !lastCoordRef.current) return;
    const coords = getCanvasCoords(e);
    if (!coords) return;

    const x0 = lastCoordRef.current.x;
    const y0 = lastCoordRef.current.y;
    const x1 = coords.x;
    const y1 = coords.y;

    drawOnCanvas(x0, y0, x1, y1, whiteboardColor, whiteboardSize, whiteboardEraser);
    sendWhiteboardDraw({
      x0,
      y0,
      x1,
      y1,
      color: whiteboardColor,
      size: whiteboardSize,
      isEraser: whiteboardEraser,
    });

    lastCoordRef.current = coords;
  };

  const stopDrawing = () => {
    isDrawingRef.current = false;
    lastCoordRef.current = null;
  };

  const clearWhiteboard = () => {
    if (!isHost) return;
    handleRemoteWhiteboardClear();
    sendWhiteboardClear();
  };

  const downloadWhiteboardSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `Whiteboard_${sessionData?.session?.title || 'Session'}_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  // Recording handlers: Strictly Host-Only with Multi-Party Audio Mixing & Cloud Storage
  const handleStartRecording = async () => {
    if (!isHost) {
      toast.error('Access Denied: Only the meeting host can record this live session.');
      return;
    }

    try {
      const activeVideoStream = isScreenSharing && screenStream ? screenStream : localStream;
      if (!activeVideoStream || activeVideoStream.getVideoTracks().length === 0) {
        toast.error('Cannot start recording: No active camera or screen stream.');
        return;
      }

      // Multi-Party Web Audio Mixing for crystal-clear host + participant audio
      const combined = new MediaStream();
      activeVideoStream.getVideoTracks().forEach((vt) => combined.addTrack(vt));

      let audioContext: AudioContext | null = null;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          audioContext = new AudioCtx();
          if (audioContext.state === 'suspended') {
            await audioContext.resume();
          }
        }
      } catch (audioCtxErr) {
        console.warn('AudioContext initialization fallback:', audioCtxErr);
      }

      audioContextRef.current = audioContext;

      if (audioContext) {
        const destination = audioContext.createMediaStreamDestination();

        // 1. Host mic audio (connect direct stream to preserve active track)
        if (localStream && localStream.getAudioTracks().length > 0) {
          try {
            const hostSource = audioContext.createMediaStreamSource(localStream);
            hostSource.connect(destination);
          } catch (e) {
            console.warn('Failed to mix host audio track:', e);
          }
        }

        // 2. Screen share system / tab audio (if sharing presentation / browser tab with audio)
        if (isScreenSharing && screenStream && screenStream.getAudioTracks().length > 0) {
          try {
            const screenSource = audioContext.createMediaStreamSource(screenStream);
            screenSource.connect(destination);
          } catch (e) {
            console.warn('Failed to mix screen share audio:', e);
          }
        }

        // 3. All connected participants' incoming audio
        peers.forEach((p) => {
          if (p.stream && p.stream.getAudioTracks().length > 0) {
            try {
              const peerSource = audioContext.createMediaStreamSource(p.stream);
              peerSource.connect(destination);
            } catch (e) {
              console.warn('Failed to mix peer audio track:', e);
            }
          }
        });

        // Add the mixed high-fidelity audio stream to the recorder
        destination.stream.getAudioTracks().forEach((at) => combined.addTrack(at));
      }

      // Fallback: If no audio track was added from destination, ensure direct local audio track is attached
      if (combined.getAudioTracks().length === 0) {
        if (localStream && localStream.getAudioTracks().length > 0) {
          localStream.getAudioTracks().forEach((at) => combined.addTrack(at));
        }
        peers.forEach((p) => {
          if (p.stream) {
            p.stream.getAudioTracks().forEach((at) => combined.addTrack(at));
          }
        });
      }

      const mimeTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4',
      ];
      const mimeType = mimeTypes.find((m) => (window as any).MediaRecorder?.isTypeSupported(m)) || '';

      const recorder = new MediaRecorder(combined, mimeType ? { mimeType } : undefined);
      recordedChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
        const meetingId = sessionData?.session?.meeting_id || roomId || 'HC-MEET';
        const safeTitle = (sessionData?.session?.title || 'Session').replace(/[^a-zA-Z0-9_-]/g, '_');
        const timestamp = new Date().toISOString().slice(0, 10);
        const fileName = `Hadescore_${meetingId}_${safeTitle}_${timestamp}.webm`;

        // 1. Instant local offline download directly to host computer
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 10000);

        // 2. Mark recording status in DB without saving heavy video file to cloud/server
        try {
          await api.post(`meet/room/${roomId}/recording-status`, { has_recording: true });
        } catch (statusErr) {
          console.warn('Could not update recording status:', statusErr);
        }

        toast.success(`Recording downloaded to your computer: ${fileName}`);
        recordedChunksRef.current = [];
      };

      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordingDuration(0);
      recordingDurationRef.current = 0;
      toast.success('Lecture recording started with audio capture.');
    } catch (err: any) {
      console.error('Recording initialization error:', err);
      toast.error('Unable to start recording in this browser: ' + (err.message || 'Unknown error'));
    }
  };

  const handleStopRecording = async (): Promise<void> => {
    return new Promise<void>((resolve) => {
      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== 'inactive') {
        const oldOnStop = rec.onstop;
        rec.onstop = async (e) => {
          try {
            if (oldOnStop) {
              await (oldOnStop as any)(e);
            }
          } catch (err) {
            console.error('Recording finalization error:', err);
          } finally {
            resolve();
          }
        };
        try {
          rec.stop();
        } catch {
          resolve();
        }
      } else {
        resolve();
      }
      if (audioContextRef.current) {
        try {
          audioContextRef.current.close().catch(() => {});
        } catch {}
        audioContextRef.current = null;
      }
      setIsRecording(false);
    });
  };

  const serverIp =
    typeof window !== 'undefined' && window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
      ? window.location.hostname
      : sessionData?.serverIp || publicInfo?.serverIp || '192.168.1.111';
  const port = typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : ':3000';
  const protocol = typeof window !== 'undefined' ? window.location.protocol : 'http:';
  const universalShareUrl = `${protocol}//${serverIp}${port}/meet/room/${roomId}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(universalShareUrl);
    setCopiedLink(true);
    setShowShareModal(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleExit = async () => {
    // 1. Discard in-progress recording on meeting exit (no auto-download, no server saving)
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {}
      recordedChunksRef.current = [];
      setIsRecording(false);
    }

    // 2. Shut down physical camera & microphone tracks immediately so LEDs turn off
    stopLobbyStream();
    if (localStream) {
      localStream.getTracks().forEach((track) => {
        try { track.stop(); } catch {}
      });
    }
    if (screenStream) {
      screenStream.getTracks().forEach((track) => {
        try { track.stop(); } catch {}
      });
    }
    if (lobbyStream) {
      lobbyStream.getTracks().forEach((track) => {
        try { track.stop(); } catch {}
      });
    }

    if (user?.role === 'SUPER_ADMIN') {
      navigate('/admin/course/meet');
    } else if (user?.role === 'STAFF') {
      navigate('/staff/meet');
    } else if (user) {
      navigate('/student/meetings');
    } else {
      setIsJoined(false);
      setSessionData(null);
      setIsGuestMode(true);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendChatMessage(chatInput);
    setChatInput('');
  };

  // ── Stage & Participant State (Top-level hooks before any early returns) ──
  const MAX_STAGE_TILES = 8;
  const visiblePeers = useMemo(() => {
    const sorted = [...peers].sort((a, b) => {
      // 1. Pinned participant comes first
      if (a.peerId === pinnedPeerId) return -1;
      if (b.peerId === pinnedPeerId) return 1;
      // 2. Host / Mentor comes next
      if (a.isHost && !b.isHost) return -1;
      if (!a.isHost && b.isHost) return 1;
      // 3. Active speaking peers
      if (a.isSpeaking && !b.isSpeaking) return -1;
      if (!a.isSpeaking && b.isSpeaking) return 1;
      // 4. Hand raised peers
      if (a.isHandRaised && !b.isHandRaised) return -1;
      if (!a.isHandRaised && b.isHandRaised) return 1;
      // 5. Camera active peers
      if (!a.isVideoOff && b.isVideoOff) return -1;
      if (a.isVideoOff && !b.isVideoOff) return 1;
      return 0;
    });

    return sorted.slice(0, MAX_STAGE_TILES);
  }, [peers, pinnedPeerId]);

  const hiddenCount = Math.max(0, peers.length - visiblePeers.length);
  const stageCount = visiblePeers.length + 1;

  // Search filter for 100+ students participant drawer
  const [participantSearch, setParticipantSearch] = useState('');
  const filteredPeers = useMemo(() => {
    if (!participantSearch.trim()) return peers;
    const q = participantSearch.toLowerCase();
    return peers.filter(
      (p) =>
        p.userName.toLowerCase().includes(q) ||
        (p.userEmail && p.userEmail.toLowerCase().includes(q))
    );
  }, [peers, participantSearch]);

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: Loading or Error States
  // ─────────────────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="h-screen w-screen bg-[#fbf8f4] flex flex-col items-center justify-center text-[#1a1d23] select-none">
        <div className="w-10 h-10 border-3 border-[#8C6D52] border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="text-base font-bold tracking-wide text-[#1a1d23]">Connecting to Hadescore Meet</h2>
        <p className="text-xs text-[#6b7280] mt-1">Verifying cryptographic authorization</p>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: Guest Knock Form (When unauthenticated or external guest visits the link)
  // ─────────────────────────────────────────────────────────────────────────────
  if (isGuestMode && !sessionData) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#fbf8f4] flex flex-col items-center justify-center p-4 sm:p-6 text-[#1a1d23] select-none">
        <div className="max-w-md w-full bg-white border border-[#ede8df] rounded-3xl p-6 sm:p-8 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-[#f5f2eb] border border-[#ede8df] flex items-center justify-center mx-auto mb-4 text-[#8C6D52]">
            <Users className="w-7 h-7" />
          </div>

          <div className="text-center mb-6">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C6D52] block mb-1">
              Guest Access • Hadescore Meet
            </span>
            <h2 className="text-xl font-bold text-[#1a1d23] leading-tight">
              {publicInfo?.title || 'Live Conference Room'}
            </h2>
            <p className="text-xs text-[#6b7280] mt-1.5 leading-relaxed">
              {publicInfo?.description || 'Ask to join this session. The host will review and admit you.'}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#faf8f5] border border-[#ede8df] text-xs space-y-1.5 mb-6 text-[#6b7280]">
            <div className="flex justify-between">
              <span>Host:</span>
              <span className="font-bold text-[#1a1d23]">
                {publicInfo?.hostName || 'Host'}
              </span>
            </div>
            {publicInfo?.course_title && (
              <div className="flex justify-between">
                <span>Course:</span>
                <span className="font-bold text-[#1a1d23] truncate max-w-[200px]">{publicInfo.course_title}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleGuestKnockSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#1a1d23] mb-1.5">
                Your Full Name
              </label>
              <input
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Arun Kumar"
                className="w-full px-3.5 py-2.5 bg-white border border-[#ede8df] rounded-xl text-xs text-[#1a1d23] placeholder-[#9ca3af] focus:outline-none focus:border-[#8C6D52] focus:ring-1 focus:ring-[#8C6D52] transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1a1d23] mb-1.5">
                Your Email Address
              </label>
              <input
                type="email"
                required
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="e.g. arun@gmail.com"
                className="w-full px-3.5 py-2.5 bg-white border border-[#ede8df] rounded-xl text-xs text-[#1a1d23] placeholder-[#9ca3af] focus:outline-none focus:border-[#8C6D52] focus:ring-1 focus:ring-[#8C6D52] transition"
              />
            </div>

            <button
              type="submit"
              disabled={guestSubmitting}
              className="w-full py-3 px-4 bg-[#8C6D52] hover:bg-[#72573f] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition tracking-wide shadow-sm flex items-center justify-center space-x-2"
            >
              {guestSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Requesting Admission...</span>
                </>
              ) : (
                <span>Ask to Join (Knock)</span>
              )}
            </button>
          </form>

          <div className="mt-6 text-center pt-4 border-t border-[#ede8df]">
            <p className="text-[11px] text-[#6b7280]">
              Already enrolled student?{' '}
              <a href="/login" className="font-bold text-[#8C6D52] hover:underline">
                Sign in with LMS account
              </a>
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#fbf8f4] flex flex-col items-center justify-center p-4 sm:p-6 text-[#1a1d23] select-none">
        <div className="max-w-md w-full bg-white border border-[#ede8df] rounded-2xl p-6 sm:p-8 text-center shadow-xl">
          <div className="w-14 h-14 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto mb-4 text-rose-600">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#1a1d23] mb-2">Unable to Join Meeting</h2>
          <p className="text-xs text-[#6b7280] mb-6 leading-relaxed">{errorMsg}</p>
          <button
            onClick={handleExit}
            className="w-full py-3 px-4 bg-[#8C6D52] hover:bg-[#72573f] text-white rounded-xl text-xs font-bold transition tracking-wide shadow-sm"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: Student Waiting Room Screen ("Knock to Join")
  // ─────────────────────────────────────────────────────────────────────────────
  if (isJoined && isWaitingRoom) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#fbf8f4] text-[#1a1d23] flex flex-col items-center justify-center p-4 sm:p-6 select-none overflow-y-auto">
        <div className="max-w-md w-full bg-white border border-[#ede8df] rounded-3xl p-6 sm:p-8 text-center shadow-xl space-y-5 my-auto">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-800">
            <Clock className="w-8 h-8 animate-pulse" />
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C6D52] block mb-1">
              Waiting for Host
            </span>
            <h2 className="text-xl font-bold text-[#1a1d23] leading-tight">
              {sessionData?.session?.title || 'Meeting Session'}
            </h2>
            <p className="text-xs text-[#6b7280] mt-2 leading-relaxed">
              Please wait. The meeting host has received your request and will admit you shortly.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#faf8f5] border border-[#ede8df] text-xs text-left space-y-2 text-[#6b7280]">
            <div className="flex justify-between">
              <span>Host:</span>
              <span className="font-bold text-[#1a1d23]">
                {sessionData?.session?.hostName || 'Host'}
              </span>
            </div>
            {sessionData?.session?.courseTitle && (
              <div className="flex justify-between">
                <span>Course:</span>
                <span className="font-bold text-[#1a1d23]">{sessionData.session.courseTitle}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Status:</span>
              <span className="font-bold text-amber-800">Knocked / Pending Host Approval</span>
            </div>
          </div>

          <button
            onClick={handleExit}
            className="w-full py-2.5 px-4 bg-[#f5f2eb] hover:bg-[#ede8df] text-[#6b7280] hover:text-[#1a1d23] rounded-xl text-xs font-bold transition border border-[#ede8df]"
          >
            Leave Waiting Room
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: Pre-Join Lobby Screen
  // ─────────────────────────────────────────────────────────────────────────────
  const isHttpsOrLocalhost =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(window.location.hostname));
  const isInsecureOrigin =
    typeof window !== 'undefined' &&
    !isHttpsOrLocalhost &&
    !dismissInsecureNotice &&
    (!window.isSecureContext || !navigator?.mediaDevices);

  if (!isJoined) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#fbf8f4] text-[#1a1d23] flex flex-col items-center justify-center p-3 sm:p-4 md:p-8 select-none overflow-y-auto">
        {isInsecureOrigin && (
          <div className="max-w-4xl w-full mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start space-x-2.5 shadow-sm">
            <AlertCircle className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
            <div className="leading-relaxed flex-1">
              <strong className="block font-bold mb-0.5">Mobile / Network Camera & Mic Notice</strong>
              Mobile browsers automatically block camera and microphone access on plain <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-[11px]">http://{window.location.host}</code>. (In production with SSL / HTTPS, camera & mic connect natively without this flag).
              <ol className="list-decimal list-inside mt-1 space-y-0.5 text-[11px] text-amber-800">
                <li>In Chrome on this device, visit <code className="bg-amber-100 px-1 rounded font-mono">chrome://flags/#unsafely-treat-insecure-origin-as-secure</code></li>
                <li>Add <code className="bg-amber-100 px-1 rounded font-mono">http://{window.location.host}</code>, select <strong>Enabled</strong>, and tap <strong>Relaunch</strong>.</li>
              </ol>
              <div className="mt-2.5 flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`http://${window.location.host}`);
                    alert(`Copied "http://${window.location.host}"! Paste this into the Chrome flag.`);
                  }}
                  className="px-2.5 py-1 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-[11px] font-bold transition shadow-xs cursor-pointer"
                >
                  Copy IP URL for Flag
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDismissInsecureNotice(true);
                sessionStorage.setItem('dismiss_insecure_notice', 'true');
              }}
              className="p-1 rounded-lg hover:bg-amber-100 text-amber-700 hover:text-amber-900 transition flex-shrink-0 cursor-pointer"
              title="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Left: Camera Preview Tile */}
          <div className="md:col-span-7 flex flex-col items-center">
            <div className="relative w-full aspect-video bg-[#eee9df] rounded-3xl overflow-hidden border-2 border-[#ede8df] shadow-lg flex items-center justify-center">
              {lobbyVideoEnabled && lobbyStream ? (
                <video ref={lobbyVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="w-20 h-20 rounded-full bg-white border-2 border-[#ede8df] flex items-center justify-center text-xl font-bold text-[#8C6D52] shadow-sm">
                    {user?.first_name ? user.first_name[0] : 'H'}
                  </div>
                  <span className="text-xs text-[#7c776e] font-medium">Camera is turned off</span>
                </div>
              )}

              {/* Lobby preview quick mic/camera toggles */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center space-x-3 bg-white/95 backdrop-blur-md px-4 py-2 rounded-full border border-[#ede8df] shadow-md">
                <button
                  onClick={() => setLobbyAudioEnabled((v) => !v)}
                  className={`p-2.5 rounded-full transition ${
                    lobbyAudioEnabled
                      ? 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23]'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                  title={lobbyAudioEnabled ? 'Mute microphone' : 'Unmute microphone'}
                >
                  {lobbyAudioEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
                <button
                  onClick={toggleLobbyVideo}
                  className={`p-2.5 rounded-full transition ${
                    lobbyVideoEnabled
                      ? 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23]'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                  title={lobbyVideoEnabled ? 'Stop camera' : 'Start camera'}
                >
                  {lobbyVideoEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Device selection dropdowns */}
            <div className="w-full grid grid-cols-2 gap-3 mt-4">
              <div>
                <label className="block text-[11px] font-bold text-[#6b7280] mb-1">Microphone</label>
                <select
                  value={selectedAudioInput}
                  onChange={(e) => setSelectedAudioInput(e.target.value)}
                  className="w-full py-1.5 px-2 bg-white border border-[#ede8df] text-xs text-[#1a1d23] rounded-xl focus:outline-none focus:border-[#8C6D52]"
                >
                  {audioDevices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `Microphone ${d.deviceId.slice(0, 4)}`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6b7280] mb-1">Camera</label>
                <select
                  value={selectedVideoInput}
                  onChange={(e) => setSelectedVideoInput(e.target.value)}
                  className="w-full py-1.5 px-2 bg-white border border-[#ede8df] text-xs text-[#1a1d23] rounded-xl focus:outline-none focus:border-[#8C6D52]"
                >
                  {videoDevices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `Camera ${d.deviceId.slice(0, 4)}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Right: Meeting Info & Join Action */}
          <div className="md:col-span-5 bg-white border border-[#ede8df] rounded-3xl p-6 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 text-[#8C6D52] mb-3">
                <ShieldCheck className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-wider">Hadescore Meet</span>
              </div>
              <h1 className="text-xl font-bold text-[#1a1d23] mb-2 leading-tight">
                {sessionData?.session?.title || 'Session Room'}
              </h1>
              <p className="text-xs text-[#6b7280] mb-6 line-clamp-3">
                {sessionData?.session?.description || 'Internal WebRTC live conference session.'}
              </p>

              <div className="space-y-3 mb-6 bg-[#faf8f5] p-4 rounded-2xl border border-[#ede8df] text-xs text-[#6b7280]">
                <div className="flex justify-between items-center">
                  <span>Room:</span>
                  <span className="font-bold text-emerald-600">
                    Active
                  </span>
                </div>
                {sessionData?.session?.courseTitle && (
                  <div className="flex justify-between items-center">
                    <span>Course:</span>
                    <span className="font-bold text-[#1a1d23] truncate max-w-[180px]">
                      {sessionData.session.courseTitle}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span>Host:</span>
                  <span className="font-bold text-[#1a1d23]">
                    {sessionData?.session?.hostName || 'Host'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Joining As:</span>
                  <span className="font-bold text-[#8C6D52] tracking-wide">
                    {user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email : guestName || 'Participant'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={async () => {
                  try {
                    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
                    if (AudioCtx) {
                      const ctx = new AudioCtx();
                      if (ctx.state === 'suspended') {
                        await ctx.resume();
                      }
                      const osc = ctx.createOscillator();
                      const gain = ctx.createGain();
                      gain.gain.value = 0.0001;
                      osc.connect(gain);
                      gain.connect(ctx.destination);
                      osc.start(0);
                      osc.stop(ctx.currentTime + 0.02);
                    }
                  } catch (e) {
                    console.warn('Audio unlock gesture notice:', e);
                  }
                  stopLobbyStream();
                  setIsJoined(true);
                }}
                className="w-full py-3.5 bg-[#8C6D52] hover:bg-[#74573f] text-white rounded-xl text-xs font-bold tracking-wide transition shadow-md shadow-[#8C6D52]/20 cursor-pointer"
              >
                Join Meeting Now
              </button>
              <button
                onClick={handleExit}
                className="w-full py-2.5 bg-transparent hover:bg-[#f5f2eb] text-[#6b7280] hover:text-[#1a1d23] rounded-xl text-xs font-semibold transition border border-[#ede8df]"
              >
                Cancel and Return
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: Live In-Call Room Interface (Exact Student Oatmeal Theme)
  // ─────────────────────────────────────────────────────────────────────────────
  const selfName = user
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email
    : (sessionData?.user?.name && sessionData.user.name !== 'Mentor' && sessionData.user.name !== 'Participant')
    ? sessionData.user.name
    : guestName || (isHost ? (sessionData?.session?.hostName || 'Host') : 'You');
  const totalCount = peers.length + 1;

  const resolvePeerName = (p: { userName?: string; isHost?: boolean }) => {
    if (p.userName && p.userName !== 'Mentor' && p.userName !== 'Participant' && p.userName !== 'Course Mentor') {
      return p.userName;
    }
    if (p.isHost) {
      return sessionData?.session?.hostName || 'Host';
    }
    return p.userName || 'Participant';
  };

  return (
    <div className="relative h-[100dvh] w-screen bg-[#fbf8f4] text-[#1a1d23] flex flex-col select-none overflow-hidden font-sans">
      {/* ── Network Interruption Auto-Recovery Overlay ── */}
      {!isConnected && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200">
          <div className="w-14 h-14 rounded-full border-4 border-[#8C6D52]/30 border-t-[#8C6D52] animate-spin mb-4" />
          <h3 className="text-base font-bold text-white mb-1.5">Reconnecting to Meeting...</h3>
          <p className="text-xs text-slate-300 max-w-sm">
            Network connection interrupted. Auto-recovery is reconnecting your audio and video streams automatically.
          </p>
        </div>
      )}

      {/* ── Call On Hold Floating Banner ── */}
      {isOnHold && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 bg-amber-600 text-white px-5 py-2.5 rounded-2xl shadow-2xl flex items-center space-x-3 border border-amber-400/40 animate-in fade-in slide-in-from-top-4">
          <PauseCircle className="w-5 h-5 text-white animate-pulse flex-shrink-0" />
          <div className="text-left">
            <p className="text-xs font-bold leading-none">Call on Hold</p>
            <p className="text-[10px] text-amber-100">Microphone and camera are paused</p>
          </div>
          <button
            onClick={() => {
              autoHoldTriggeredRef.current = false;
              toggleCallHold();
            }}
            className="ml-2 px-3 py-1 bg-white hover:bg-amber-50 text-amber-900 text-xs font-bold rounded-xl transition cursor-pointer flex items-center space-x-1 shadow-sm"
          >
            <PlayCircle className="w-3.5 h-3.5 text-amber-900" />
            <span>Resume Call</span>
          </button>
        </div>
      )}

      {/* ── Top Header Bar ── */}
      <header className="h-14 px-3 sm:px-5 bg-white/95 backdrop-blur-md border-b border-[#ede8df] flex items-center justify-between z-20 flex-shrink-0 shadow-xs">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#8C6D52] flex items-center justify-center font-bold text-white text-xs sm:text-sm shadow-xs flex-shrink-0">
            H
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5 sm:space-x-2">
              <h2 className="text-xs sm:text-sm font-bold text-[#1a1d23] tracking-wide truncate max-w-[120px] sm:max-w-[200px] md:max-w-[320px]">
                {sessionData?.session?.title || 'Hadescore Meet'}
              </h2>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                LIVE
              </span>
              {isCloudflareSfuActive && (
                <span className="hidden md:inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200 flex-shrink-0">
                  <Radio className="w-2.5 h-2.5 text-amber-600 animate-pulse" />
                  <span>CLOUDFLARE SFU (100+)</span>
                </span>
              )}
            </div>
            <div className="flex items-center space-x-1.5 sm:space-x-2 text-[10px] sm:text-[11px] text-[#6b7280]">
              <span className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
              <span className="font-mono text-[#8C6D52] font-bold">{formatTimer(meetingDuration)}</span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline truncate max-w-[140px]">{sessionData?.session?.courseTitle || 'Live Conference'}</span>
              {timeRemainingSeconds !== null && timeRemainingSeconds > 0 && timeRemainingSeconds <= 300 && (
                <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse flex-shrink-0">
                  {Math.floor(timeRemainingSeconds / 60)}m {timeRemainingSeconds % 60}s left
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center / Right controls */}
        <div className="flex items-center space-x-2 sm:space-x-2.5 flex-shrink-0">
          {/* Recording Status / Trigger */}
          {isRecording ? (
            <button
              onClick={handleStopRecording}
              className="px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold flex items-center space-x-1.5 animate-pulse cursor-pointer shadow-xs"
              title="Click to Stop & Save Recording"
            >
              <span className="w-2 h-2 rounded-full bg-rose-600" />
              <span>REC {formatTimer(recordingDuration)}</span>
            </button>
          ) : isHost ? (
            <button
              onClick={handleStartRecording}
              className="hidden sm:flex items-center space-x-1 px-2.5 py-1 rounded-xl bg-white hover:bg-rose-50 border border-[#ede8df] text-xs font-semibold text-[#1a1d23] shadow-xs transition cursor-pointer"
              title="Record this live session directly to video"
            >
              <Radio className="w-3.5 h-3.5 text-rose-600" />
              <span>Record</span>
            </button>
          ) : null}

          {/* Share Meeting Link */}
          <button
            onClick={() => setShowShareModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#8C6D52] hover:bg-[#74573f] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
            title="Share Meeting Link"
          >
            <Share2 className="w-3.5 h-3.5 text-white" />
            <span>Share Link</span>
          </button>
        </div>
      </header>

      {isInsecureOrigin && (
        <div className="bg-amber-50 border-b border-amber-200 px-3 py-1.5 text-center text-[11px] text-amber-900 font-medium flex flex-wrap items-center justify-center gap-1.5 flex-shrink-0">
          <AlertCircle className="w-3.5 h-3.5 text-amber-700 flex-shrink-0" />
          <span>Microphone/Camera blocked on HTTP. On mobile enable in Chrome: <code className="bg-amber-100 px-1 rounded">chrome://flags/#unsafely-treat-insecure-origin-as-secure</code></span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(`http://${window.location.host}`);
              alert(`Copied "http://${window.location.host}"! Paste this into the Chrome flag.`);
            }}
            className="px-2 py-0.5 bg-amber-800 text-white rounded text-[10px] font-bold shadow-xs cursor-pointer"
          >
            Copy IP
          </button>
        </div>
      )}

      {/* ── Sleek Non-Obstructive Top Knock Notification (Never Covers Video) ── */}
      {isHost && admissionRequests.length > 0 && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 max-w-lg w-[92%] sm:w-auto bg-slate-900/90 backdrop-blur-md border border-amber-400/30 text-white rounded-2xl px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center space-x-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span className="font-semibold text-amber-300">
              {admissionRequests[0].userName}
            </span>
            <span className="text-[11px] text-slate-300 hidden sm:inline">
              ({admissionRequests[0].userEmail || 'Student knocking'})
            </span>
            {admissionRequests.length > 1 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] text-white">
                +{admissionRequests.length - 1} more
              </span>
            )}
          </div>
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => hostAdmitPeer(admissionRequests[0].peerId)}
              className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              Admit
            </button>
            <button
              onClick={() => hostDenyPeer(admissionRequests[0].peerId)}
              className="px-2 py-1 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white text-xs font-medium transition cursor-pointer"
            >
              Deny
            </button>
            <button
              onClick={() => setActiveDrawer('participants')}
              title="View all in sidebar"
              className="px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 text-xs transition cursor-pointer"
            >
              All
            </button>
          </div>
        </div>
      )}

      {/* ── Main Stage Area ── */}
      <div className="flex-1 relative flex overflow-hidden min-h-0">
        {/* Video Canvas Container */}
        <div className="flex-1 p-2 sm:p-3 md:p-4 overflow-y-auto flex flex-col justify-center items-center min-h-0">
          {isSomeoneSharing ? (
            /* Screen Sharing Layout */
            <div className="w-full h-full flex flex-col md:flex-row gap-2 sm:gap-3">
              <div className="flex-1 h-full min-h-[220px] bg-[#f0ece4] rounded-2xl overflow-hidden border border-[#ede8df] relative flex items-center justify-center shadow-xs">
                {isScreenSharing && screenStream ? (
                  <video
                    ref={localScreenVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                  />
                ) : screenSharer?.stream ? (
                  <video
                    ref={remoteScreenVideoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-xs text-[#6b7280]">Presenting display stream...</div>
                )}
                <div className="absolute top-3 left-3 px-3 py-1 rounded-xl bg-white/95 backdrop-blur-md text-[#1a1d23] text-xs font-bold flex items-center space-x-1.5 border border-[#ede8df] shadow-xs">
                  <Monitor className="w-3.5 h-3.5 text-[#8C6D52]" />
                  <span>{isScreenSharing ? 'You are presenting' : `${screenSharer?.userName} is presenting`}</span>
                </div>
              </div>

              {/* Side Strip */}
              <div className="w-full md:w-64 h-32 md:h-full flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto flex-shrink-0">
                <div className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0">
                  <VideoTile
                    stream={localStream}
                    name={selfName}
                    role={user?.role}
                    isSelf={true}
                    isHost={isHost}
                    isMuted={!audioEnabled}
                    isVideoOff={!videoEnabled}
                    isSpeaking={localSpeaking}
                    isHandRaised={isHandRaised}
                    isHold={isOnHold}
                    isPinned={pinnedPeerId === 'self'}
                    onPin={() => setPinnedPeerId(pinnedPeerId === 'self' ? null : 'self')}
                  />
                </div>

                {visiblePeers.map((peer) => (
                  <div key={peer.peerId} className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0">
                    <VideoTile
                      stream={peer.stream}
                      name={resolvePeerName(peer)}
                      role={peer.role}
                      isHost={peer.isHost}
                      isMuted={peer.isMuted}
                      isSpeakerMuted={isSpeakerMuted}
                      isVideoOff={peer.isVideoOff}
                      isSpeaking={peer.isSpeaking}
                      isHandRaised={peer.isHandRaised}
                      isHold={peer.isHold}
                      canManage={isHost}
                      onMutePeer={() => hostMutePeer(peer.peerId)}
                      onTogglePeerMic={() => hostTogglePeerMic(peer.peerId)}
                      onEjectPeer={() => hostEjectPeer(peer.peerId)}
                      isPinned={pinnedPeerId === peer.peerId}
                      onPin={() => setPinnedPeerId(pinnedPeerId === peer.peerId ? null : peer.peerId)}
                    />
                  </div>
                ))}

                {hiddenCount > 0 && (
                  <button
                    onClick={() => setActiveDrawer('participants')}
                    className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0 rounded-2xl bg-[#faf8f5] hover:bg-[#ede8df] border-2 border-dashed border-[#ede8df] flex flex-col items-center justify-center p-2 text-center transition cursor-pointer text-[#8C6D52]"
                  >
                    <Users className="w-5 h-5 mb-1" />
                    <span className="text-xs font-bold text-[#1a1d23]">+{hiddenCount} More</span>
                    <span className="text-[10px] text-[#7c776e]">in attendance</span>
                  </button>
                )}
              </div>
            </div>
          ) : isWhiteboardOpen ? (
            /* Collaborative Whiteboard Canvas Mode */
            <div className="w-full h-full flex flex-col md:flex-row gap-2 sm:gap-3">
              <div className="flex-1 h-full min-h-[300px] bg-white rounded-3xl overflow-hidden border border-[#ede8df] relative flex flex-col shadow-sm">
                {/* Whiteboard Controls Header */}
                <div className="h-12 px-3 sm:px-4 bg-[#faf8f5] border-b border-[#ede8df] flex items-center justify-between flex-shrink-0">
                  <div className="flex items-center space-x-2 sm:space-x-3">
                    <span className="text-xs font-bold text-[#1a1d23] flex items-center space-x-1.5">
                      <PenTool className="w-4 h-4 text-[#8C6D52]" />
                      <span>{isHost ? 'Live Whiteboard' : 'Host Presentation Board'}</span>
                    </span>

                    {/* Host Only Drawing Tools: Colors, Sizes, Eraser */}
                    {isHost && (
                      <>
                        {/* Colors */}
                        <div className="flex items-center space-x-1.5 pl-2 sm:pl-3 border-l border-[#ede8df]">
                          {['#1a1d23', '#8C6D52', '#dc2626', '#2563eb', '#16a34a'].map((c) => (
                            <button
                              key={c}
                              onClick={() => {
                                setWhiteboardColor(c);
                                setWhiteboardEraser(false);
                              }}
                              className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                                whiteboardColor === c && !whiteboardEraser ? 'scale-125 ring-2 ring-offset-1 ring-[#8C6D52]' : 'hover:scale-110'
                              }`}
                              style={{ backgroundColor: c }}
                              title={`Color ${c}`}
                            />
                          ))}
                        </div>

                        {/* Size Selector */}
                        <div className="hidden sm:flex items-center space-x-1 pl-2 border-l border-[#ede8df]">
                          {[2, 4, 8].map((s) => (
                            <button
                              key={s}
                              onClick={() => setWhiteboardSize(s)}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                                whiteboardSize === s ? 'bg-[#8C6D52] text-white' : 'bg-white border border-[#ede8df] text-[#6b7280]'
                              }`}
                            >
                              {s === 2 ? 'Thin' : s === 4 ? 'Med' : 'Thick'}
                            </button>
                          ))}
                        </div>

                        {/* Eraser */}
                        <button
                          onClick={() => setWhiteboardEraser(!whiteboardEraser)}
                          className={`p-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 cursor-pointer ${
                            whiteboardEraser ? 'bg-[#8C6D52] text-white' : 'bg-white hover:bg-[#ede8df] text-[#6b7280] border border-[#ede8df]'
                          }`}
                          title="Eraser"
                        >
                          <Eraser className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* Actions: Clear (Host Only), Snapshot (All), Close (All) */}
                  <div className="flex items-center space-x-1.5">
                    {isHost && (
                      <button
                        onClick={clearWhiteboard}
                        className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-[#ede8df] text-[11px] font-bold transition flex items-center space-x-1 cursor-pointer"
                        title="Clear Board"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span className="hidden sm:inline">Clear</span>
                      </button>
                    )}
                    <button
                      onClick={downloadWhiteboardSnapshot}
                      className="px-2 py-1 rounded-lg bg-white hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df] text-[11px] font-bold transition flex items-center space-x-1 cursor-pointer"
                      title="Save Whiteboard Snapshot as PNG"
                    >
                      <Download className="w-3 h-3 text-[#8C6D52]" />
                      <span className="hidden sm:inline">Export</span>
                    </button>
                    <button
                      onClick={() => setIsWhiteboardOpen(false)}
                      className="p-1 rounded-lg hover:bg-[#ede8df] text-[#6b7280] transition cursor-pointer"
                      title="Close Whiteboard"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Canvas Area: Strictly Host Drawing Only */}
                <div
                  ref={whiteboardContainerRef}
                  className={`flex-1 w-full h-full relative bg-[#fbf8f4] touch-none overflow-hidden ${isHost ? 'cursor-crosshair' : 'cursor-default'}`}
                >
                  <canvas
                    ref={canvasRef}
                    onMouseDown={isHost ? startDrawing : undefined}
                    onMouseMove={isHost ? drawMove : undefined}
                    onMouseUp={isHost ? stopDrawing : undefined}
                    onMouseLeave={isHost ? stopDrawing : undefined}
                    onTouchStart={isHost ? startDrawing : undefined}
                    onTouchMove={isHost ? drawMove : undefined}
                    onTouchEnd={isHost ? stopDrawing : undefined}
                    className="w-full h-full block touch-none"
                  />
                </div>
              </div>

              {/* Side Strip */}
              <div className="w-full md:w-64 h-32 md:h-full flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto flex-shrink-0">
                <div className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0">
                  <VideoTile
                    stream={localStream}
                    name={selfName}
                    role={user?.role}
                    isSelf={true}
                    isHost={isHost}
                    isMuted={!audioEnabled}
                    isVideoOff={!videoEnabled}
                    isSpeaking={localSpeaking}
                    isHandRaised={isHandRaised}
                    isHold={isOnHold}
                    isPinned={pinnedPeerId === 'self'}
                    onPin={() => setPinnedPeerId(pinnedPeerId === 'self' ? null : 'self')}
                  />
                </div>

                {visiblePeers.map((peer) => (
                  <div key={peer.peerId} className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0">
                    <VideoTile
                      stream={peer.stream}
                      name={resolvePeerName(peer)}
                      role={peer.role}
                      isHost={peer.isHost}
                      isMuted={peer.isMuted}
                      isSpeakerMuted={isSpeakerMuted}
                      isVideoOff={peer.isVideoOff}
                      isSpeaking={peer.isSpeaking}
                      isHandRaised={peer.isHandRaised}
                      isHold={peer.isHold}
                      canManage={isHost}
                      onMutePeer={() => hostMutePeer(peer.peerId)}
                      onTogglePeerMic={() => hostTogglePeerMic(peer.peerId)}
                      onEjectPeer={() => hostEjectPeer(peer.peerId)}
                      isPinned={pinnedPeerId === peer.peerId}
                      onPin={() => setPinnedPeerId(pinnedPeerId === peer.peerId ? null : peer.peerId)}
                    />
                  </div>
                ))}

                {hiddenCount > 0 && (
                  <button
                    onClick={() => setActiveDrawer('participants')}
                    className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0 rounded-2xl bg-[#faf8f5] hover:bg-[#ede8df] border-2 border-dashed border-[#ede8df] flex flex-col items-center justify-center p-2 text-center transition cursor-pointer text-[#8C6D52]"
                  >
                    <Users className="w-5 h-5 mb-1" />
                    <span className="text-xs font-bold text-[#1a1d23]">+{hiddenCount} More</span>
                    <span className="text-[10px] text-[#7c776e]">in attendance</span>
                  </button>
                )}
              </div>
            </div>
          ) : pinnedPeerId ? (
            /* Microsoft Teams-Style Spotlight Mode */
            <div className="w-full h-full flex flex-col md:flex-row gap-2 sm:gap-3 p-1">
              {/* Main Large Spotlight Stage */}
              <div className="flex-1 h-full min-h-[300px] rounded-2xl overflow-hidden relative shadow-lg">
                <div className="absolute top-3 left-3 z-30 flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-900/85 backdrop-blur-md text-amber-300 border border-amber-400/30 text-xs font-bold shadow-md">
                  <Pin className="w-3.5 h-3.5 text-amber-400" />
                  <span>Spotlight</span>
                  <button
                    onClick={() => setPinnedPeerId(null)}
                    className="ml-2 px-1.5 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-white text-[10px] cursor-pointer"
                  >
                    Unpin
                  </button>
                </div>
                {pinnedPeerId === 'self' ? (
                  <VideoTile
                    stream={localStream}
                    name={selfName}
                    role={user?.role}
                    isSelf={true}
                    isHost={isHost}
                    isMuted={!audioEnabled}
                    isVideoOff={!videoEnabled}
                    isSpeaking={localSpeaking}
                    isHandRaised={isHandRaised}
                    isHold={isOnHold}
                    isPinned={true}
                    onPin={() => setPinnedPeerId(null)}
                  />
                ) : (
                  (() => {
                    const p = peers.find((x) => x.peerId === pinnedPeerId);
                    if (!p) return null;
                    return (
                      <VideoTile
                        stream={p.stream}
                        name={resolvePeerName(p)}
                        role={p.role}
                        isHost={p.isHost}
                        isMuted={p.isMuted}
                        isSpeakerMuted={isSpeakerMuted}
                        isVideoOff={p.isVideoOff}
                        isSpeaking={p.isSpeaking}
                        isHandRaised={p.isHandRaised}
                        isHold={p.isHold}
                        canManage={isHost}
                        onMutePeer={() => hostMutePeer(p.peerId)}
                        onTogglePeerMic={() => hostTogglePeerMic(p.peerId)}
                        onEjectPeer={() => hostEjectPeer(p.peerId)}
                        isPinned={true}
                        onPin={() => setPinnedPeerId(null)}
                      />
                    );
                  })()
                )}
              </div>

              {/* Side Filmstrip for all other participants */}
              <div className="w-full md:w-64 h-32 md:h-full flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto flex-shrink-0">
                {pinnedPeerId !== 'self' && (
                  <div className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0">
                    <VideoTile
                      stream={localStream}
                      name={selfName}
                      role={user?.role}
                      isSelf={true}
                      isHost={isHost}
                      isMuted={!audioEnabled}
                      isVideoOff={!videoEnabled}
                      isSpeaking={localSpeaking}
                      isHandRaised={isHandRaised}
                      isHold={isOnHold}
                      isPinned={false}
                      onPin={() => setPinnedPeerId('self')}
                    />
                  </div>
                )}
                {peers.filter((p) => p.peerId !== pinnedPeerId).map((peer) => (
                  <div key={peer.peerId} className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0">
                    <VideoTile
                      stream={peer.stream}
                      name={resolvePeerName(peer)}
                      role={peer.role}
                      isHost={peer.isHost}
                      isMuted={peer.isMuted}
                      isSpeakerMuted={isSpeakerMuted}
                      isVideoOff={peer.isVideoOff}
                      isSpeaking={peer.isSpeaking}
                      isHandRaised={peer.isHandRaised}
                      isHold={peer.isHold}
                      canManage={isHost}
                      onMutePeer={() => hostMutePeer(peer.peerId)}
                      onTogglePeerMic={() => hostTogglePeerMic(peer.peerId)}
                      onEjectPeer={() => hostEjectPeer(peer.peerId)}
                      isPinned={false}
                      onPin={() => setPinnedPeerId(peer.peerId)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Responsive Grid Mode (Capped to Max 8-9 Active Stage Tiles for 100+ Student Smoothness) */
            <div
              className={`w-full h-full max-h-full grid gap-2 sm:gap-3 p-1 transition-all duration-300 place-items-stretch ${
                stageCount === 1
                  ? 'grid-cols-1 max-w-4xl max-h-[85vh]'
                  : stageCount === 2
                  ? 'grid-cols-1 sm:grid-cols-2 max-w-5xl'
                  : stageCount <= 4
                  ? 'grid-cols-2 sm:grid-cols-2 max-w-5xl'
                  : stageCount <= 6
                  ? 'grid-cols-2 sm:grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
              }`}
            >
              {/* Local Participant Tile */}
              <VideoTile
                stream={localStream}
                name={selfName}
                role={user?.role}
                isSelf={true}
                isHost={isHost}
                isMuted={!audioEnabled}
                isVideoOff={!videoEnabled}
                isSpeaking={localSpeaking}
                isHandRaised={isHandRaised}
                isHold={isOnHold}
                isPinned={pinnedPeerId === 'self'}
                onPin={() => setPinnedPeerId(pinnedPeerId === 'self' ? null : 'self')}
              />

              {/* Visible Remote Participants (Active Speakers / Hand Raised / Stage Prioritized) */}
              {visiblePeers.map((peer) => (
                <VideoTile
                  key={peer.peerId}
                  stream={peer.stream}
                  name={resolvePeerName(peer)}
                  role={peer.role}
                  isHost={peer.isHost}
                  isMuted={peer.isMuted}
                  isSpeakerMuted={isSpeakerMuted}
                  isVideoOff={peer.isVideoOff}
                  isSpeaking={peer.isSpeaking}
                  isHandRaised={peer.isHandRaised}
                  isHold={peer.isHold}
                  canManage={isHost}
                  onMutePeer={() => hostMutePeer(peer.peerId)}
                  onTogglePeerMic={() => hostTogglePeerMic(peer.peerId)}
                  onEjectPeer={() => hostEjectPeer(peer.peerId)}
                  isPinned={pinnedPeerId === peer.peerId}
                  onPin={() => setPinnedPeerId(pinnedPeerId === peer.peerId ? null : peer.peerId)}
                />
              ))}

              {/* Roster Overflow Card for 100+ Students */}
              {hiddenCount > 0 && (
                <button
                  onClick={() => setActiveDrawer('participants')}
                  className="p-4 rounded-2xl bg-[#faf8f5] hover:bg-[#ede8df] border-2 border-dashed border-[#ede8df] flex flex-col items-center justify-center space-y-1.5 transition text-[#8C6D52] cursor-pointer shadow-xs group"
                >
                  <div className="w-12 h-12 rounded-full bg-white border border-[#ede8df] flex items-center justify-center text-[#8C6D52] group-hover:scale-105 transition shadow-xs">
                    <Users className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-[#1a1d23]">+{hiddenCount} More in Class</span>
                  <span className="text-[10px] text-[#7c776e]">Click to view full attendee roster</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── Slide-Out Drawers (Chat & Participants) ── */}
        {activeDrawer !== 'none' && (
          <aside className="fixed sm:static inset-y-0 right-0 w-full sm:w-80 md:w-96 bg-white border-l border-[#ede8df] flex flex-col z-50 sm:z-30 shadow-2xl sm:shadow-xl animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="h-14 px-5 border-b border-[#ede8df] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {activeDrawer === 'chat' && <MessageSquare className="w-4 h-4 text-[#8C6D52]" />}
                {activeDrawer === 'participants' && <Users className="w-4 h-4 text-[#8C6D52]" />}
                <h3 className="text-sm font-bold text-[#1a1d23] tracking-wide">
                  {activeDrawer === 'chat' ? 'Meeting Chat' : `Participants (${totalCount})`}
                </h3>
              </div>
              <button
                onClick={() => setActiveDrawer('none')}
                className="p-1 rounded-lg text-[#6b7280] hover:text-[#1a1d23] hover:bg-[#f5f2eb] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chat Drawer Body */}
            {activeDrawer === 'chat' && (
              <div className="flex-1 flex flex-col justify-between overflow-hidden">
                <div className="flex-1 p-4 overflow-y-auto space-y-3">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#6b7280]">
                      <MessageSquare className="w-8 h-8 text-[#ede8df] mb-2" />
                      <span>No messages yet. Send a query to the room.</span>
                    </div>
                  ) : (
                    chatMessages.map((msg) => (
                      <div key={msg.id} className="text-xs space-y-1">
                        <div className="flex items-center justify-between text-[#6b7280]">
                          <span className="font-bold text-[#1a1d23] flex items-center space-x-1">
                            <span>{msg.senderName}</span>
                            {msg.isHost && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] bg-[#8C6D52] text-white font-bold ml-1">
                                HOST
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] text-[#9ca3af]">
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-2xl bg-[#faf8f5] border border-[#ede8df] text-[#1a1d23] leading-relaxed">
                          {msg.message}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-3 border-t border-[#ede8df] bg-[#faf8f5] flex items-center space-x-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type message..."
                    className="flex-1 py-2 px-3 bg-white border border-[#ede8df] text-xs text-[#1a1d23] rounded-xl focus:outline-none focus:border-[#8C6D52]"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    className="p-2 rounded-xl bg-[#8C6D52] hover:bg-[#72573f] text-white disabled:opacity-40 transition shadow-xs"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}

            {/* Participants Drawer Body */}
            {activeDrawer === 'participants' && (
              <div className="flex-1 p-4 overflow-y-auto space-y-4">
                {/* Waiting Room Section for Host */}
                {isHost && admissionRequests.length > 0 && (
                  <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                      <span>Waiting for Admission ({admissionRequests.length})</span>
                    </div>
                    {admissionRequests.map((req) => (
                      <div key={req.peerId} className="flex items-center justify-between text-xs p-1.5 bg-white rounded-xl border border-amber-100">
                        <div>
                          <div className="font-bold text-[#1a1d23]">{req.userName}</div>
                          <div className="text-[10px] text-[#6b7280]">{req.userEmail}</div>
                        </div>
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={() => hostAdmitPeer(req.peerId)}
                            title="Admit"
                            className="p-1 rounded-lg bg-[#8C6D52] text-white hover:bg-[#72573f]"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => hostDenyPeer(req.peerId)}
                            title="Deny"
                            className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Search attendee input for 100+ students */}
                {peers.length > 3 && (
                  <div className="relative mb-2">
                    <input
                      type="text"
                      value={participantSearch}
                      onChange={(e) => setParticipantSearch(e.target.value)}
                      placeholder={`Search ${peers.length} attendees...`}
                      className="w-full px-3 py-1.5 pl-8 bg-[#faf8f5] border border-[#ede8df] rounded-xl text-xs text-[#1a1d23] placeholder-[#9ca3af] focus:outline-none focus:border-[#8C6D52]"
                    />
                    <Users className="w-3.5 h-3.5 text-[#8C6D52] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    {participantSearch && (
                      <button
                        onClick={() => setParticipantSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-[#1a1d23]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}

                {/* Local user row */}
                <div className="p-3 rounded-2xl bg-[#faf8f5] border border-[#ede8df] flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-full bg-white border border-[#ede8df] flex items-center justify-center font-bold text-[#8C6D52]">
                      {selfName[0]}
                    </div>
                    <div>
                      <div className="font-bold text-[#1a1d23] flex items-center space-x-1">
                        <span>{selfName}</span>
                        <span className="text-[10px] text-[#8C6D52] font-bold">(You)</span>
                        {isHost && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] bg-[#8C6D52] text-white font-bold uppercase shadow-2xs">
                            HOST
                          </span>
                        )}
                        {isOnHold && (
                          <span className="px-1 py-0.2 rounded text-[8px] bg-amber-500 text-white font-bold animate-pulse">
                            ON HOLD
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1 text-[#6b7280]">
                    {audioEnabled ? <Mic className="w-3.5 h-3.5 text-emerald-600" /> : <MicOff className="w-3.5 h-3.5 text-rose-500" />}
                    {videoEnabled ? <Video className="w-3.5 h-3.5 text-emerald-600" /> : <VideoOff className="w-3.5 h-3.5 text-rose-500" />}
                  </div>
                </div>

                {/* Peer user rows */}
                {filteredPeers.length === 0 && participantSearch ? (
                  <div className="p-4 text-center text-xs text-[#9ca3af]">
                    No attendees match "{participantSearch}"
                  </div>
                ) : (
                  filteredPeers.map((peer) => {
                    const peerDisplayName = (peer.userName && peer.userName !== 'Mentor' && peer.userName !== 'Participant')
                      ? peer.userName
                      : (peer.isHost ? (sessionData?.session?.hostName || 'Host') : (peer.userName || 'Participant'));
                    return (
                      <div key={peer.peerId} className="p-3 rounded-2xl bg-white border border-[#ede8df] flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-8 h-8 rounded-full bg-[#f5f2eb] border border-[#ede8df] flex items-center justify-center font-bold text-[#74573f]">
                            {(peerDisplayName[0] || 'P').toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-[#1a1d23] flex items-center space-x-1">
                              <span>{peerDisplayName}</span>
                              {peer.isHost && (
                                <span className="px-1.5 py-0.5 rounded text-[8px] bg-[#8C6D52] text-white font-bold uppercase shadow-2xs">
                                  HOST
                                </span>
                              )}
                              {peer.isHold && (
                                <span className="px-1 py-0.2 rounded text-[8px] bg-amber-500 text-white font-bold animate-pulse">
                                  ON HOLD
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="flex items-center space-x-1 text-[#6b7280]">
                            {!peer.isMuted ? <Mic className="w-3.5 h-3.5 text-emerald-600" /> : <MicOff className="w-3.5 h-3.5 text-rose-500" />}
                            {!peer.isVideoOff ? <Video className="w-3.5 h-3.5 text-emerald-600" /> : <VideoOff className="w-3.5 h-3.5 text-rose-500" />}
                          </div>
                          {isHost && (
                            <div className="flex items-center space-x-1 ml-2 border-l border-[#ede8df] pl-2">
                              <button
                                onClick={() => hostTogglePeerMic(peer.peerId)}
                                title={peer.isMuted ? 'Unmute participant' : 'Mute participant'}
                                className={`p-1 rounded-lg transition cursor-pointer ${
                                  peer.isMuted ? 'hover:bg-emerald-50 text-emerald-600' : 'hover:bg-rose-50 text-rose-600'
                                }`}
                              >
                                {peer.isMuted ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
                              </button>
                              <button
                                onClick={() => hostEjectPeer(peer.peerId)}
                                title="Remove participant"
                                className="p-1 rounded-lg hover:bg-rose-50 text-rose-600 transition cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* ── Bottom Control Toolbar ── */}
      <footer className="h-16 sm:h-18 px-2 sm:px-6 bg-white/95 backdrop-blur-md border-t border-[#ede8df] flex items-center justify-between z-30 flex-shrink-0 shadow-[0_-4px_20px_rgba(0,0,0,0.03)] w-full">
        <div className="hidden lg:flex items-center space-x-2 text-xs text-[#6b7280]">
          <ShieldCheck className="w-4 h-4 text-[#8C6D52]" />
          <span>Hadescore Meet</span>
        </div>

        {/* Center Docked Meeting Action Buttons */}
        <div className="flex items-center space-x-1 sm:space-x-2 md:space-x-3 mx-auto">
          {/* Microphone Button (Auto-Detects Inserted Device: Bluetooth, Earphones, or Default Mic) */}
          <button
            onClick={toggleAudio}
            className={`p-2 sm:p-3 rounded-xl transition cursor-pointer flex items-center justify-center ${
              audioEnabled
                ? 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
                : 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
            }`}
            title={
              audioEnabled
                ? isBluetoothDevice
                  ? `Mute Microphone (Bluetooth: ${activeAudioDevice?.label || 'Connected'})`
                  : isHeadsetDevice
                  ? `Mute Microphone (Headphones: ${activeAudioDevice?.label || 'Connected'})`
                  : 'Mute Microphone'
                : 'Unmute Microphone'
            }
          >
            {audioEnabled ? (
              isBluetoothDevice ? (
                <Bluetooth className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600" />
              ) : isHeadsetDevice ? (
                <Headphones className="w-4 h-4 sm:w-5 sm:h-5 text-[#8C6D52]" />
              ) : (
                <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
              )
            ) : (
              <MicOff className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>

          {/* Speaker Off / Incoming Audio Mute (Both Admin & Student) */}
          <button
            onClick={() => {
              const nextState = !isSpeakerMuted;
              setIsSpeakerMuted(nextState);
              if (nextState) {
                toast('Meeting Audio Muted (Speaker Off)');
              } else {
                toast.success('Meeting Audio Active (Speaker On)');
              }
            }}
            className={`p-2 sm:p-3 rounded-xl transition cursor-pointer flex items-center justify-center ${
              isSpeakerMuted
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
                : 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
            }`}
            title={isSpeakerMuted ? 'Turn Speaker On (Unmute Incoming Audio)' : 'Turn Speaker Off (Mute Incoming Audio)'}
          >
            {isSpeakerMuted ? (
              <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            ) : (
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>

          {/* Camera Button (Clean, Native On/Off without Blur Clutter) */}
          <button
            onClick={toggleVideo}
            className={`p-2 sm:p-3 rounded-xl transition cursor-pointer flex items-center justify-center ${
              videoEnabled
                ? 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
                : 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
            }`}
            title={videoEnabled ? 'Stop Camera' : 'Start Camera'}
          >
            {videoEnabled ? <Video className="w-4 h-4 sm:w-5 sm:h-5" /> : <VideoOff className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          {/* Screen Share Button (Hidden on Mobile) */}
          <button
            onClick={toggleScreenShare}
            className={`hidden sm:flex p-2 sm:p-3 rounded-xl transition cursor-pointer ${
              isScreenSharing
                ? 'bg-[#8C6D52] text-white ring-2 ring-[#8C6D52]'
                : 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
            }`}
            title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
          >
            <Monitor className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Interactive Whiteboard Button - STRICTLY HOST & ADMIN ONLY */}
          {isHost && (
            <button
              onClick={() => setIsWhiteboardOpen(!isWhiteboardOpen)}
              className={`p-2 sm:p-3 rounded-xl transition cursor-pointer ${
                isWhiteboardOpen
                  ? 'bg-[#8C6D52] text-white ring-2 ring-[#8C6D52]'
                  : 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
              }`}
              title={isWhiteboardOpen ? 'Close Whiteboard' : 'Open Whiteboard (Host Only)'}
            >
              <PenTool className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          {/* Raise Hand Button */}
          <button
            onClick={toggleHandRaise}
            className={`p-2 sm:p-3 rounded-xl transition cursor-pointer ${
              isHandRaised
                ? 'bg-amber-600 text-white ring-2 ring-amber-500'
                : 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
            }`}
            title={isHandRaised ? 'Lower Hand' : 'Raise Hand'}
          >
            <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Floating Emoji Reactions Picker */}
          <div className="relative">
            <button
              onClick={() => setShowReactionsPicker(!showReactionsPicker)}
              className={`p-2 sm:p-3 rounded-xl transition cursor-pointer flex items-center justify-center ${
                showReactionsPicker
                  ? 'bg-[#8C6D52] text-white'
                  : 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
              }`}
              title="React to Speaker (Live Floating Reactions)"
            >
              <Smile className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Reactions Horizontal Popover Menu */}
            {showReactionsPicker && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-50 bg-white border border-[#ede8df] rounded-2xl p-1.5 shadow-2xl flex items-center space-x-1 animate-in fade-in zoom-in-95 duration-150">
                <button
                  onClick={() => {
                    sendReaction('thumbs-up');
                    setShowReactionsPicker(false);
                  }}
                  className="p-2 rounded-xl hover:bg-emerald-50 text-emerald-600 transition cursor-pointer"
                  title="Thumbs Up"
                >
                  <ThumbsUp className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  onClick={() => {
                    sendReaction('heart');
                    setShowReactionsPicker(false);
                  }}
                  className="p-2 rounded-xl hover:bg-rose-50 text-rose-500 transition cursor-pointer"
                  title="Heart"
                >
                  <Heart className="w-4 h-4 sm:w-5 sm:h-5 fill-rose-500" />
                </button>
                <button
                  onClick={() => {
                    sendReaction('clap');
                    setShowReactionsPicker(false);
                  }}
                  className="p-2 rounded-xl hover:bg-amber-50 text-amber-600 transition cursor-pointer"
                  title="Clap"
                >
                  <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  onClick={() => {
                    sendReaction('fire');
                    setShowReactionsPicker(false);
                  }}
                  className="p-2 rounded-xl hover:bg-orange-50 text-orange-500 transition cursor-pointer"
                  title="Fire"
                >
                  <Flame className="w-4 h-4 sm:w-5 sm:h-5 fill-orange-500" />
                </button>
                <button
                  onClick={() => {
                    sendReaction('sparkles');
                    setShowReactionsPicker(false);
                  }}
                  className="p-2 rounded-xl hover:bg-yellow-50 text-yellow-600 transition cursor-pointer"
                  title="Brilliant"
                >
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  onClick={() => {
                    sendReaction('smile');
                    setShowReactionsPicker(false);
                  }}
                  className="p-2 rounded-xl hover:bg-cyan-50 text-cyan-600 transition cursor-pointer"
                  title="Smile"
                >
                  <Smile className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            )}
          </div>

          {/* Chat Drawer Toggle */}
          <button
            onClick={() => setActiveDrawer(activeDrawer === 'chat' ? 'none' : 'chat')}
            className={`relative p-2 sm:p-3 rounded-xl transition cursor-pointer ${
              activeDrawer === 'chat'
                ? 'bg-[#8C6D52] text-white'
                : 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
            }`}
            title="Meeting Chat"
          >
            <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-rose-500 text-white text-[9px] sm:text-[10px] font-bold rounded-full">
                {unreadChatCount}
              </span>
            )}
          </button>

          {/* Participants Drawer Toggle */}
          <button
            onClick={() => setActiveDrawer(activeDrawer === 'participants' ? 'none' : 'participants')}
            className={`relative p-2 sm:p-3 rounded-xl transition cursor-pointer ${
              activeDrawer === 'participants'
                ? 'bg-[#8C6D52] text-white'
                : 'bg-[#f5f2eb] hover:bg-[#ede8df] text-[#1a1d23] border border-[#ede8df]'
            }`}
            title="Participant Roster"
          >
            <Users className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="absolute -top-1 -right-1 px-1 sm:px-1.5 py-0.2 bg-[#ede8df] text-[#74573f] text-[9px] sm:text-[10px] font-bold rounded-full">
              {totalCount}
            </span>
          </button>


        </div>

        {/* Right Actions: Leave / End Meeting */}
        <div className="flex items-center space-x-1 sm:space-x-2 flex-shrink-0">
          {isHost ? (
            <>
              <button
                onClick={handleExit}
                className="hidden sm:inline-block py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-xl bg-white hover:bg-[#f5f2eb] text-xs font-bold text-[#1a1d23] border border-[#ede8df] transition shadow-xs cursor-pointer"
              >
                Leave
              </button>
              <button
                onClick={() => setShowEndModal(true)}
                className="p-2 sm:py-2.5 sm:px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white tracking-wide shadow-md shadow-rose-600/20 transition flex items-center space-x-1 sm:space-x-1.5 cursor-pointer"
                title="End Meeting for Everyone"
              >
                <PhoneOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">End All</span>
              </button>
            </>
          ) : (
            <button
              onClick={handleExit}
              className="p-2 sm:py-2.5 sm:px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white tracking-wide shadow-md shadow-rose-600/20 transition flex items-center space-x-1 sm:space-x-1.5 cursor-pointer"
              title="Leave Meeting"
            >
              <PhoneOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Leave</span>
            </button>
          )}
        </div>
      </footer>

      {/* ── Host End Meeting Confirmation Modal ── */}
      {showEndModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-[#ede8df] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[#1a1d23] mb-2">End Meeting for Everyone?</h3>
            <p className="text-xs text-[#6b7280] leading-relaxed mb-6">
              This action will terminate the WebRTC session, disconnect all active students, and finalize attendance logs for this conference.
            </p>
            <div className="flex items-center justify-end space-x-3">
              <button
                onClick={() => setShowEndModal(false)}
                className="py-2 px-4 rounded-xl bg-[#f5f2eb] hover:bg-[#ede8df] text-xs font-semibold text-[#1a1d23] transition border border-[#ede8df]"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  hostEndMeeting();
                  setShowEndModal(false);
                  await handleExit();
                }}
                className="py-2 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white transition shadow-sm cursor-pointer"
              >
                End Meeting Now
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── Share Meeting Modal (Single Universal Share Link) ── */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-[#ede8df] rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-[#8C6D52]">
                <Share2 className="w-5 h-5 text-[#8C6D52]" />
                <h3 className="text-base font-bold text-[#1a1d23]">Share Meeting Link</h3>
              </div>
              <button
                onClick={() => setShowShareModal(false)}
                className="p-1 rounded-lg hover:bg-[#f5f2eb] text-[#6b7280] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#6b7280] leading-relaxed">
              Send this single link to students or attendees to let them join or knock for admission from any phone, laptop, or browser.
            </p>

            {/* ONE SINGLE Direct Share Link Box */}
            <div className="p-4 rounded-2xl bg-[#faf8f5] border border-[#ede8df] space-y-3">
              <label className="text-[11px] font-bold text-[#1a1d23] flex items-center justify-between">
                <span>Meeting Invite Link</span>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold border border-emerald-200">
                  Ready to Share
                </span>
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={universalShareUrl}
                  className="flex-1 px-3 py-2 bg-white border border-[#ede8df] rounded-xl text-xs text-[#1a1d23] font-mono select-all focus:outline-none"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(universalShareUrl);
                    setCopiedLink(true);
                    toast.success('Meeting link copied to clipboard!');
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="px-3.5 py-2 bg-[#8C6D52] hover:bg-[#72573f] text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer shadow-xs"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>

              {/* Quick WhatsApp Share Action */}
              <div className="pt-2 flex items-center justify-between border-t border-[#ede8df]">
                <span className="text-[11px] text-[#7c776e]">Direct invite options:</span>
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Join Hadescore Live Session: ${universalShareUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1 hover:underline cursor-pointer"
                >
                  <span>Share via WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                onClick={() => setShowShareModal(false)}
                className="w-full py-2.5 bg-[#8C6D52] hover:bg-[#72573f] text-white rounded-xl text-xs font-bold transition tracking-wide cursor-pointer shadow-sm"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Live Floating Reactions Layer ── */}
      {reactions.length > 0 && (
        <div className="fixed bottom-24 right-4 sm:right-8 z-40 pointer-events-none flex flex-col items-end space-y-2">
          {reactions.map((r) => {
            let icon = <Smile className="w-5 h-5 text-cyan-500" />;
            if (r.type === 'thumbs-up') icon = <ThumbsUp className="w-5 h-5 text-emerald-500 fill-emerald-500" />;
            else if (r.type === 'heart') icon = <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />;
            else if (r.type === 'clap') icon = <Hand className="w-5 h-5 text-amber-500 fill-amber-500" />;
            else if (r.type === 'fire') icon = <Flame className="w-5 h-5 text-orange-500 fill-orange-500" />;
            else if (r.type === 'sparkles') icon = <Sparkles className="w-5 h-5 text-yellow-500 fill-yellow-500" />;

            return (
              <div
                key={r.id}
                className="flex items-center space-x-2 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-full shadow-lg border border-[#ede8df] animate-in fade-in slide-in-from-bottom-6 duration-300"
              >
                {icon}
                <span className="text-[11px] font-bold text-[#1a1d23]">{r.senderName}</span>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default MeetRoom;