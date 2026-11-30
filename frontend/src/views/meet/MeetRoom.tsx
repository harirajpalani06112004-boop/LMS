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
      className={`group relative w-full h-full min-h-[140px] sm:min-h-[160px] md:min-h-[180px] bg-[#f1f5f9] dark:bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center transition-all duration-200 border ${
        isSpeaking
          ? 'border-[#0052FF] ring-2 ring-[#0052FF]/60 shadow-lg shadow-[#0052FF]/20'
          : isPinned
          ? 'border-amber-400/80 ring-2 ring-amber-400/40 shadow-md'
          : 'border-[#e2e8f0] dark:border-white/10 shadow-xs'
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
                ? 'bg-[#0052FF] text-white'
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
          style={{ imageRendering: 'crisp-edges' }}
          className="w-full h-full object-cover relative z-10"
        />
      )}

      {/* Centered Clean Avatar when Camera Inactive */}
      {!hasLiveVideo && (
        <div className="flex flex-col items-center justify-center space-y-2 sm:space-y-3 bg-[#f8fafc] dark:bg-slate-900 w-full h-full">
          <div
            className={`w-14 h-14 sm:w-20 sm:h-20 rounded-full flex items-center justify-center text-lg sm:text-xl font-bold shadow-sm transition ${
              isSpeaking
                ? 'bg-emerald-100 text-emerald-700 ring-4 ring-emerald-400/50 animate-pulse'
                : 'bg-white border-2 border-[#e2e8f0] text-[#0052FF]'
            }`}
          >
            {initials || 'HC'}
          </div>
          <div className="flex items-center space-x-1.5 max-w-[85%] px-2">
            <span className="text-[11px] sm:text-xs text-[#64748b] font-medium tracking-wide truncate">
              {displayName}
            </span>
            {isHost && (
              <span className="px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold tracking-wider bg-[#0052FF] text-white uppercase shrink-0 shadow-2xs">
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
            <span className="px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold tracking-wider bg-[#0052FF] text-white uppercase shrink-0 shadow-2xs">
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
          ? { deviceId: { ideal: selectedVideoInput }, width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 } }
          : cams[0]
          ? { deviceId: { ideal: cams[0].deviceId }, width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 }, facingMode: 'user' }
          : { facingMode: 'user', width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 } };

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
          ? { deviceId: { ideal: selectedVideoInput }, width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 } }
          : { facingMode: 'user', width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 } };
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
  const [whiteboardColor, setWhiteboardColor] = useState('#0f172a');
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
      ctx.strokeStyle = isEraser ? '#f0f6fc' : color;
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
  const recordingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordingAnimFrameRef = useRef<number | null>(null);
  const recordingIntervalRef = useRef<any>(null);
  const recordingVideoCacheRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const recordingAudioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const highpassProcessorRef = useRef<BiquadFilterNode | null>(null);
  const recordingConnectedAudioTracksRef = useRef<Set<string>>(new Set());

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

  const selfName = user
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email
    : (sessionData?.user?.name && sessionData.user.name !== 'Mentor' && sessionData.user.name !== 'Participant')
    ? sessionData.user.name
    : guestName || (isHost ? (sessionData?.session?.hostName || 'Host') : 'You');

  const resolvePeerName = (p: { userName?: string; isHost?: boolean }) => {
    if (p.userName && p.userName !== 'Mentor' && p.userName !== 'Participant' && p.userName !== 'Course Mentor') {
      return p.userName;
    }
    if (p.isHost) {
      return sessionData?.session?.hostName || 'Host';
    }
    return p.userName || 'Participant';
  };

  // Up-to-date state refs for the Whole-Meeting Studio Compositor
  const peersRef = useRef(peers);
  peersRef.current = peers;
  const localStreamRef = useRef(localStream);
  localStreamRef.current = localStream;
  const screenStreamRef = useRef(screenStream);
  screenStreamRef.current = screenStream;
  const isScreenSharingRef = useRef(isScreenSharing);
  isScreenSharingRef.current = isScreenSharing;
  const isWhiteboardOpenRef = useRef(isWhiteboardOpen);
  isWhiteboardOpenRef.current = isWhiteboardOpen;
  const localSpeakingRef = useRef(localSpeaking);
  localSpeakingRef.current = localSpeaking;
  const audioEnabledRef = useRef(audioEnabled);
  audioEnabledRef.current = audioEnabled;
  const videoEnabledRef = useRef(videoEnabled);
  videoEnabledRef.current = videoEnabled;
  const pinnedPeerIdRef = useRef(pinnedPeerId);
  pinnedPeerIdRef.current = pinnedPeerId;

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

  // ── Helper to draw rounded rectangle on canvas ──
  const drawCanvasRoundRect = (
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) => {
    const radius = Math.min(r, Math.max(0, w / 2), Math.max(0, h / 2));
    c.beginPath();
    c.moveTo(x + radius, y);
    c.arcTo(x + w, y, x + w, y + h, radius);
    c.arcTo(x + w, y + h, x, y + h, radius);
    c.arcTo(x, y + h, x, y, radius);
    c.arcTo(x, y, x + w, y, radius);
    c.closePath();
  };

  // ── Render Participant Tile in Exact Oatmeal Theme (Matches Live In-Call Screen) ──
  const renderRecordingParticipantTile = (
    ctx: CanvasRenderingContext2D,
    p: {
      id: string;
      name: string;
      stream: MediaStream | null | undefined;
      isSelf: boolean;
      isHost: boolean;
      isSpeaking?: boolean;
      isMuted?: boolean;
      isVideoOff?: boolean;
      isPinned?: boolean;
    },
    x: number,
    y: number,
    w: number,
    h: number,
    getVideoEl: (id: string, s: MediaStream | null | undefined) => HTMLVideoElement | null
  ) => {
    if (w <= 0 || h <= 0) return;

    // 1. Card Container: Background #f8fafc (warm oatmeal cream) & border #e2e8f0
    ctx.fillStyle = '#f8fafc';
    drawCanvasRoundRect(ctx, x, y, w, h, 20);
    ctx.fill();

    // Active speaking border: #0052FF (warm brown accent)
    if (p.isSpeaking) {
      ctx.strokeStyle = '#0052FF';
      ctx.lineWidth = 3.5;
    } else {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
    }
    ctx.stroke();

    // 2. Video Frame if camera is enabled and playing
    const vEl = !p.isVideoOff && p.stream ? getVideoEl(p.id, p.stream) : null;
    let videoDrawn = false;
    if (vEl && vEl.videoWidth > 0 && !vEl.paused) {
      try {
        ctx.save();
        drawCanvasRoundRect(ctx, x + 2, y + 2, w - 4, h - 4, 18);
        ctx.clip();
        const vW = vEl.videoWidth;
        const vH = vEl.videoHeight;
        const scale = Math.max((w - 4) / vW, (h - 4) / vH);
        const rW = vW * scale;
        const rH = vH * scale;
        const rX = x + 2 + (w - 4 - rW) / 2;
        const rY = y + 2 + (h - 4 - rH) / 2;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(vEl, rX, rY, rW, rH);
        ctx.restore();
        videoDrawn = true;
      } catch {}
    }

    // 3. Camera Inactive: Render Center Avatar (Exact Match to Screenshot!)
    if (!videoDrawn) {
      const cx = x + w / 2;
      const cy = y + h / 2 - 18;
      const rad = Math.min(68, Math.max(34, Math.min(w, h) * 0.16));

      // Circular Avatar Container: White circle with #e2e8f0 outline
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = p.isSpeaking ? '#0052FF' : '#e2e8f0';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Initials in avatar (e.g. "HP", "HT")
      const nameParts = (p.name || 'Participant').trim().split(/\s+/).filter(Boolean);
      const initials = nameParts.length >= 2
        ? (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
        : (nameParts[0] ? nameParts[0].slice(0, 2).toUpperCase() : (p.isHost ? 'H' : 'HC'));

      ctx.fillStyle = '#0052FF';
      ctx.font = `bold ${Math.round(rad * 0.65)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials, cx, cy);

      // Name text below avatar
      const labelName = p.name || 'Participant';
      ctx.fillStyle = '#64748b';
      ctx.font = `bold ${Math.min(18, Math.max(12, Math.round(w * 0.035)))}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const textY = cy + rad + 24;
      if (p.isHost) {
        // Measure name + host badge
        const nW = ctx.measureText(labelName).width;
        const badgeW = 44;
        const totalW = nW + 8 + badgeW;
        const startX = cx - totalW / 2;

        ctx.textAlign = 'left';
        ctx.fillText(labelName, startX, textY);

        // Brown Host Pill Badge
        const bX = startX + nW + 8;
        const bY = textY - 11;
        ctx.fillStyle = '#0052FF';
        drawCanvasRoundRect(ctx, bX, bY, badgeW, 20, 5);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HOST', bX + badgeW / 2, textY);
      } else {
        ctx.fillText(labelName, cx, textY);
      }
    }

    // 4. Bottom-Left Dark Pill (Exact Match: Name + (You) + HOST)
    const displayName = p.name || 'Participant';
    const tagH = 30;
    const tagX = x + 16;
    const tagY = y + h - tagH - 16;

    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const nameMeasure = ctx.measureText(displayName).width;
    let pillW = nameMeasure + 24;
    if (p.isSelf) pillW += 40;
    if (p.isHost) pillW += 44;
    pillW = Math.min(w - 70, pillW);

    ctx.fillStyle = 'rgba(26, 29, 35, 0.9)'; // Dark oatmeal slate
    drawCanvasRoundRect(ctx, tagX, tagY, pillW, tagH, 10);
    ctx.fill();

    let curTextX = tagX + 12;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayName, curTextX, tagY + tagH / 2);
    curTextX += nameMeasure + 8;

    if (p.isSelf && curTextX + 32 < tagX + pillW) {
      ctx.fillStyle = '#fcd34d'; // Amber (You)
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('(You)', curTextX, tagY + tagH / 2);
      curTextX += 34;
    }

    if (p.isHost && curTextX + 40 < tagX + pillW) {
      const hBadgeW = 36;
      const hBadgeH = 16;
      ctx.fillStyle = '#0052FF';
      drawCanvasRoundRect(ctx, curTextX, tagY + (tagH - hBadgeH) / 2, hBadgeW, hBadgeH, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HOST', curTextX + hBadgeW / 2, tagY + tagH / 2);
    }

    // 5. Bottom-Right Red Mute Badge (Red circle with white mic off slash)
    if (p.isMuted) {
      const muteX = x + w - 28;
      const muteY = y + h - 28;
      ctx.beginPath();
      ctx.arc(muteX, muteY, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();

      // White slash across
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(muteX - 5, muteY + 5);
      ctx.lineTo(muteX + 5, muteY - 5);
      ctx.stroke();
    }

    // 6. Top-Right Pin Icon if pinned or host
    if (p.isPinned || p.isHost) {
      const pinX = x + w - 28;
      const pinY = y + 28;
      ctx.beginPath();
      ctx.arc(pinX, pinY, 11, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(26, 29, 35, 0.8)';
      ctx.fill();

      // Small pin shape
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pinX, pinY - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(pinX, pinY);
      ctx.lineTo(pinX, pinY + 5);
      ctx.stroke();
    }
  };

  // ── Recording handlers: Whole-Meeting Studio Compositor ──
  const handleStartRecording = async () => {
    if (!isHost) {
      toast.error('Access Denied: Only the meeting host can record this live session.');
      return;
    }

    try {
      // 1. Prepare 1920x1080 Full HD Studio Compositor Canvas
      const canvas = document.createElement('canvas');
      canvas.width = 1920;
      canvas.height = 1080;
      recordingCanvasRef.current = canvas;
      const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
      if (!ctx) {
        throw new Error('Canvas 2D context not available');
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // 2. Studio-Grade Low-Latency Web Audio Mixing with Noise Cancellation & Voice Presence
      let audioContext: AudioContext | null = null;
      let destination: MediaStreamAudioDestinationNode | null = null;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          // Interactive latencyHint minimizes internal audio buffers to <15ms to eliminate late audio/desync
          audioContext = new AudioCtx({ latencyHint: 'interactive', sampleRate: 48000 });
          if (audioContext.state === 'suspended') {
            await audioContext.resume();
          }
          destination = audioContext.createMediaStreamDestination();

          // 1. Studio Highpass Filter (85Hz, Q=0.7) - Cuts mic rumble, desk taps, AC and laptop fan drone
          const highpass = audioContext.createBiquadFilter();
          highpass.type = 'highpass';
          highpass.frequency.setValueAtTime(85, audioContext.currentTime);
          highpass.Q.setValueAtTime(0.7, audioContext.currentTime);

          // 2. Vocal Presence Booster (2400Hz, +2.5dB, Q=1.0) - Boosts vocal speech clarity for student listening
          const presence = audioContext.createBiquadFilter();
          presence.type = 'peaking';
          presence.frequency.setValueAtTime(2400, audioContext.currentTime);
          presence.gain.setValueAtTime(2.5, audioContext.currentTime);
          presence.Q.setValueAtTime(1.0, audioContext.currentTime);

          // 3. Studio Dynamics Compressor / Limiter - Prevents distortion when speaking loud, elevates quiet voices
          const compressor = audioContext.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-24, audioContext.currentTime);
          compressor.knee.setValueAtTime(10, audioContext.currentTime);
          compressor.ratio.setValueAtTime(4, audioContext.currentTime);
          compressor.attack.setValueAtTime(0.003, audioContext.currentTime); // 3ms instant response
          compressor.release.setValueAtTime(0.15, audioContext.currentTime); // 150ms smooth recovery

          // Wire processing chain: input -> highpass -> presence -> compressor -> destination
          highpass.connect(presence);
          presence.connect(compressor);
          compressor.connect(destination);

          highpassProcessorRef.current = highpass;

          // Continuous silent carrier to keep destination clock synchronized and prevent timestamp drift
          const osc = audioContext.createOscillator();
          const gain = audioContext.createGain();
          gain.gain.setValueAtTime(0, audioContext.currentTime);
          osc.connect(gain);
          gain.connect(destination);
          osc.start();
        }
      } catch (audioCtxErr) {
        console.warn('AudioContext initialization fallback:', audioCtxErr);
      }

      audioContextRef.current = audioContext;
      recordingAudioDestRef.current = destination;
      recordingConnectedAudioTracksRef.current = new Set();

      // Audio track mixer helper that routes any stream track through our noise-cancellation pipeline
      const connectTrackToMixer = (track: MediaStreamTrack | null | undefined) => {
        if (!track || track.readyState === 'ended' || recordingConnectedAudioTracksRef.current.has(track.id)) {
          return;
        }
        if (!audioContextRef.current || !highpassProcessorRef.current) return;
        try {
          const src = audioContextRef.current.createMediaStreamSource(new MediaStream([track]));
          src.connect(highpassProcessorRef.current);
          recordingConnectedAudioTracksRef.current.add(track.id);
        } catch (e) {
          console.warn('Could not connect audio track to recording mixer:', e);
        }
      };

      // Connect Initial Tracks (Host mic & Screen Audio)
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach(connectTrackToMixer);
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getAudioTracks().forEach(connectTrackToMixer);
      }

      // Helper to retrieve or create hardware-accelerated video elements for video streams
      const getVideoElement = (id: string, stream: MediaStream | null | undefined): HTMLVideoElement | null => {
        if (!stream) return null;
        const vTracks = stream.getVideoTracks();
        if (vTracks.length === 0 || !vTracks[0].enabled) return null;

        let el = recordingVideoCacheRef.current.get(id);
        if (!el) {
          el = document.createElement('video');
          el.muted = true;
          el.playsInline = true;
          el.autoplay = true;
          el.setAttribute('playsinline', 'true');
          el.setAttribute('webkit-playsinline', 'true');
          recordingVideoCacheRef.current.set(id, el);
        }
        if (el.srcObject !== stream) {
          el.srcObject = stream;
          el.play().catch(() => {});
        }
        return el;
      };

      const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
      };

      // ── Main Compositor Stage Renderer ──
      let frameCount = 0;
      const renderStage = () => {
        frameCount++;

        // Dynamically connect any newly arrived or unmuted audio tracks on EVERY frame (0ms latency)
        if (audioContextRef.current && highpassProcessorRef.current) {
          // 1. Host/Staff mic (picks up immediately when host unmutes or changes mic)
          if (localStreamRef.current) {
            localStreamRef.current.getAudioTracks().forEach(connectTrackToMixer);
          }
          // 2. Screen share system audio
          if (screenStreamRef.current) {
            screenStreamRef.current.getAudioTracks().forEach(connectTrackToMixer);
          }
          // 3. All student & participant audio
          peersRef.current.forEach((peer) => {
            if (peer.stream) {
              peer.stream.getAudioTracks().forEach(connectTrackToMixer);
            }
          });
        }

        // Clear canvas with exact meeting room backdrop (#f0f6fc Oatmeal Theme)
        ctx.fillStyle = '#f0f6fc';
        ctx.fillRect(0, 0, 1920, 1080);

        // ── TOP HEADER BAR (56px height, Clean White Oatmeal Style) ──
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1920, 56);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 56);
        ctx.lineTo(1920, 56);
        ctx.stroke();

        // Logo "H" box
        drawCanvasRoundRect(ctx, 20, 10, 36, 36, 10);
        ctx.fillStyle = '#0052FF';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('H', 38, 28);

        // Title
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.textAlign = 'left';
        const sessionTitle = sessionData?.session?.title || 'Hadescore Live Session';
        const displayTitle = sessionTitle.length > 50 ? sessionTitle.slice(0, 48) + '...' : sessionTitle;
        ctx.fillText(displayTitle, 68, 28);

        // LIVE Green Badge
        const titleW = ctx.measureText(displayTitle).width;
        drawCanvasRoundRect(ctx, 80 + titleW, 16, 46, 24, 12);
        ctx.fillStyle = '#ecfdf5';
        ctx.fill();
        ctx.strokeStyle = '#a7f3d0';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#047857';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('LIVE', 80 + titleW + 23, 28);

        // Meeting Duration Timer
        ctx.fillStyle = '#0052FF';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'left';
        const timerText = formatTime(recordingDurationRef.current);
        ctx.fillText(`• ${timerText}`, 138 + titleW, 28);

        // Right side: REC Indicator pill
        drawCanvasRoundRect(ctx, 1750, 14, 146, 28, 14);
        ctx.fillStyle = '#fff1f2';
        ctx.fill();
        ctx.strokeStyle = '#fecdd3';
        ctx.lineWidth = 1;
        ctx.stroke();

        const isBlinkOn = Math.floor(frameCount / 25) % 2 === 0;
        ctx.beginPath();
        ctx.arc(1766, 28, 5, 0, Math.PI * 2);
        ctx.fillStyle = isBlinkOn ? '#e11d48' : '#fda4af';
        ctx.fill();

        ctx.fillStyle = '#be123c';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`REC ${timerText}`, 1778, 28);

        // ── STAGE AREA (Y: 72 to 1060, Height: 988px) ──
        const currentPeers = peersRef.current;
        const currentScreenSharer = currentPeers.find((p) => p.isScreenSharing);
        const isSharing = Boolean(
          isScreenSharingRef.current ||
          currentScreenSharer ||
          (isWhiteboardOpenRef.current && canvasRef.current)
        );

        const pinnedId = pinnedPeerIdRef.current;
        const isSpotlight = Boolean(pinnedId && !isSharing);

        if (isSharing) {
          // ── MODE A: SPOTLIGHT PRESENTATION WITH SIDE FILMSTRIP ──
          // Maximize presentation area for razor-sharp code & text readability in 1080p
          const stageX = 20;
          const stageY = 72;
          const stageW = 1460;
          const stageH = 988;

          ctx.fillStyle = '#f8fafc';
          drawCanvasRoundRect(ctx, stageX, stageY, stageW, stageH, 18);
          ctx.fill();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Draw Screen Share or Whiteboard
          if (isWhiteboardOpenRef.current && canvasRef.current) {
            ctx.save();
            drawCanvasRoundRect(ctx, stageX + 2, stageY + 2, stageW - 4, stageH - 4, 16);
            ctx.clip();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(canvasRef.current, stageX + 2, stageY + 2, stageW - 4, stageH - 4);
            ctx.restore();
          } else {
            const screenEl = isScreenSharingRef.current && screenStreamRef.current
              ? getVideoElement('host-screen', screenStreamRef.current)
              : currentScreenSharer?.stream
              ? getVideoElement('peer-screen', currentScreenSharer.stream)
              : null;

            if (screenEl && screenEl.videoWidth > 0) {
              const sW = screenEl.videoWidth;
              const sH = screenEl.videoHeight;
              const scale = Math.min((stageW - 12) / sW, (stageH - 12) / sH);
              const rW = sW * scale;
              const rH = sH * scale;
              const rX = stageX + (stageW - rW) / 2;
              const rY = stageY + (stageH - rH) / 2;
              ctx.save();
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(screenEl, rX, rY, rW, rH);
              ctx.restore();
            } else {
              ctx.fillStyle = '#6b7280';
              ctx.font = '16px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('Displaying presentation stream...', stageX + stageW / 2, stageY + stageH / 2);
            }
          }

          // Presenter pill on presentation stage
          const presenterName = isScreenSharingRef.current
            ? 'You are presenting'
            : isWhiteboardOpenRef.current
            ? 'Live Collaborative Whiteboard'
            : `${currentScreenSharer?.userName || 'Participant'} is presenting`;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          const textW = ctx.measureText(presenterName).width;
          drawCanvasRoundRect(ctx, stageX + 20, stageY + 20, textW + 44, 32, 10);
          ctx.fill();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#0052FF';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`${presenterName} (Screen)`, stageX + 32, stageY + 36);

          // Side Filmstrip: Stacked Participants in Oatmeal theme
          const stripX = 1500;
          const stripY = 72;
          const stripW = 400;
          const stripH = 988;

          const allParts = [
            {
              id: 'self',
              name: selfName,
              stream: localStreamRef.current,
              isSelf: true,
              isHost: true,
              isSpeaking: localSpeakingRef.current,
              isMuted: !audioEnabledRef.current,
              isVideoOff: !videoEnabledRef.current,
              isPinned: pinnedPeerId === 'self',
            },
            ...currentPeers.map((p) => ({
              id: p.peerId,
              name: resolvePeerName(p),
              stream: p.stream,
              isSelf: false,
              isHost: p.isHost,
              isSpeaking: p.isSpeaking,
              isMuted: p.isMuted,
              isVideoOff: p.isVideoOff,
              isPinned: pinnedPeerId === p.peerId,
            })),
          ];

          const maxVisible = Math.min(allParts.length, 4);
          const gap = 14;
          const tileH = Math.floor((stripH - (maxVisible - 1) * gap) / maxVisible);

          for (let i = 0; i < maxVisible; i++) {
            const p = allParts[i];
            const pY = stripY + i * (tileH + gap);
            renderRecordingParticipantTile(ctx, p, stripX, pY, stripW, tileH, getVideoElement);
          }
        } else if (isSpotlight) {
          // ── MODE B: SPOTLIGHT PINNED PARTICIPANT (LARGE STAGE) ──
          const stageX = 20;
          const stageY = 72;
          const stageW = 1460;
          const stageH = 988;

          const spotlightPart = pinnedId === 'self'
            ? {
                id: 'self',
                name: selfName,
                stream: localStreamRef.current,
                isSelf: true,
                isHost: true,
                isSpeaking: localSpeakingRef.current,
                isMuted: !audioEnabledRef.current,
                isVideoOff: !videoEnabledRef.current,
                isPinned: true,
              }
            : (() => {
                const peer = currentPeers.find((p) => p.peerId === pinnedId);
                return peer
                  ? {
                      id: peer.peerId,
                      name: resolvePeerName(peer),
                      stream: peer.stream,
                      isSelf: false,
                      isHost: peer.isHost,
                      isSpeaking: peer.isSpeaking,
                      isMuted: peer.isMuted,
                      isVideoOff: peer.isVideoOff,
                      isPinned: true,
                    }
                  : null;
              })();

          if (spotlightPart) {
            renderRecordingParticipantTile(ctx, spotlightPart, stageX, stageY, stageW, stageH, getVideoElement);
          }

          // Side Strip for non-pinned participants
          const sideParts = [
            ...(pinnedId !== 'self' ? [{
              id: 'self',
              name: selfName,
              stream: localStreamRef.current,
              isSelf: true,
              isHost: true,
              isSpeaking: localSpeakingRef.current,
              isMuted: !audioEnabledRef.current,
              isVideoOff: !videoEnabledRef.current,
              isPinned: false,
            }] : []),
            ...currentPeers.filter((p) => p.peerId !== pinnedId).map((p) => ({
              id: p.peerId,
              name: resolvePeerName(p),
              stream: p.stream,
              isSelf: false,
              isHost: p.isHost,
              isSpeaking: p.isSpeaking,
              isMuted: p.isMuted,
              isVideoOff: p.isVideoOff,
              isPinned: false,
            })),
          ];

          const stripX = 1500;
          const stripY = 72;
          const stripW = 400;
          const stripH = 988;
          const maxVisible = Math.min(sideParts.length, 4);
          const gap = 14;
          const tileH = Math.floor((stripH - (maxVisible - 1) * gap) / maxVisible);

          for (let i = 0; i < maxVisible; i++) {
            const p = sideParts[i];
            const pY = stripY + i * (tileH + gap);
            renderRecordingParticipantTile(ctx, p, stripX, pY, stripW, tileH, getVideoElement);
          }
        } else {
          // ── MODE C: MULTI-PARTY GRID (EXACT LIVE ROOM VIEW - MATCHES SCREENSHOT) ──
          const allParts = [
            {
              id: 'self',
              name: selfName,
              stream: localStreamRef.current,
              isSelf: true,
              isHost: true,
              isSpeaking: localSpeakingRef.current,
              isMuted: !audioEnabledRef.current,
              isVideoOff: !videoEnabledRef.current,
              isPinned: pinnedPeerId === 'self',
            },
            ...currentPeers.map((p) => ({
              id: p.peerId,
              name: resolvePeerName(p),
              stream: p.stream,
              isSelf: false,
              isHost: p.isHost,
              isSpeaking: p.isSpeaking,
              isMuted: p.isMuted,
              isVideoOff: p.isVideoOff,
              isPinned: pinnedPeerId === p.peerId,
            })),
          ];

          const count = allParts.length;

          if (count === 1) {
            // Single participant centered
            const cellW = 1280;
            const cellH = 960;
            const cellX = (1920 - cellW) / 2;
            const cellY = 78;
            renderRecordingParticipantTile(ctx, allParts[0], cellX, cellY, cellW, cellH, getVideoElement);
          } else if (count === 2) {
            // EXACT SCREENSHOT LAYOUT: 2 Equal Cards Side-by-Side in 1080p!
            const gap = 24;
            const gridX = 24;
            const gridW = 1872;
            const cellW = Math.floor((gridW - gap) / 2); // 924px each
            const cellH = 976;
            const cellY = 76;

            renderRecordingParticipantTile(ctx, allParts[0], gridX, cellY, cellW, cellH, getVideoElement);
            renderRecordingParticipantTile(ctx, allParts[1], gridX + cellW + gap, cellY, cellW, cellH, getVideoElement);
          } else {
            // 3 or more participants
            let cols = 2;
            let rows = 2;
            if (count <= 4) { cols = 2; rows = 2; }
            else if (count <= 6) { cols = 3; rows = 2; }
            else if (count <= 9) { cols = 3; rows = 3; }
            else { cols = 4; rows = 3; }

            const gridX = 24;
            const gridY = 76;
            const gridW = 1872;
            const gridH = 980;
            const gap = 16;

            const cellW = Math.floor((gridW - (cols - 1) * gap) / cols);
            const cellH = Math.floor((gridH - (rows - 1) * gap) / rows);

            for (let i = 0; i < Math.min(count, cols * rows); i++) {
              const c = i % cols;
              const r = Math.floor(i / cols);
              const cellX = gridX + c * (cellW + gap);
              const cellY = gridY + r * (cellH + gap);
              renderRecordingParticipantTile(ctx, allParts[i], cellX, cellY, cellW, cellH, getVideoElement);
            }
          }
        }
      };

      // ── DUAL-CLOCK FRAME ENGINE: Prevents Audio/Video Lag & Timestamp Desynchronization ──
      let lastRenderTime = performance.now();
      const FRAME_MS = 1000 / 30; // 33.33ms (steady 30fps)

      const tick = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;
        const now = performance.now();
        if (now - lastRenderTime >= FRAME_MS - 3) {
          lastRenderTime = now;
          renderStage();
        }
      };

      // 1. Foreground smooth sync with display refresh
      const animLoop = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          tick();
          recordingAnimFrameRef.current = requestAnimationFrame(animLoop);
        }
      };
      recordingAnimFrameRef.current = requestAnimationFrame(animLoop);

      // 2. Background Steady Timer: Guarantees 30fps frames even when tab is minimized or backgrounded!
      recordingIntervalRef.current = setInterval(tick, 33);

      // 3. Capture 30fps canvas stream and combine with noise-cancelled audio
      const canvasStream = canvas.captureStream(30);
      const canvasVideoTrack = canvasStream.getVideoTracks()[0];
      if (canvasVideoTrack) {
        canvasVideoTrack.contentHint = 'detail';
      }
      const combined = new MediaStream();
      canvasStream.getVideoTracks().forEach((vt) => combined.addTrack(vt));

      if (destination) {
        destination.stream.getAudioTracks().forEach((at) => combined.addTrack(at));
      } else if (localStreamRef.current && localStreamRef.current.getAudioTracks().length > 0) {
        localStreamRef.current.getAudioTracks().forEach((at) => combined.addTrack(at));
      }

      const mimeTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4',
      ];
      const mimeType = mimeTypes.find((m) => (window as any).MediaRecorder?.isTypeSupported(m)) || '';

      // High-Bitrate Studio Recorder: 6.0 Mbps Full HD 1080p Video + 192 kbps Voice for pristine student playback
      const recorder = new MediaRecorder(combined, {
        mimeType: mimeType || undefined,
        videoBitsPerSecond: 6000000,
        audioBitsPerSecond: 192000,
      });
      recordedChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        if (recordingIntervalRef.current) {
          clearInterval(recordingIntervalRef.current);
          recordingIntervalRef.current = null;
        }
        if (recordingAnimFrameRef.current) {
          cancelAnimationFrame(recordingAnimFrameRef.current);
          recordingAnimFrameRef.current = null;
        }
        highpassProcessorRef.current = null;

        recordingVideoCacheRef.current.forEach((el) => {
          try { el.srcObject = null; } catch {}
        });
        recordingVideoCacheRef.current.clear();
        recordingConnectedAudioTracksRef.current.clear();

        const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
        const meetingId = sessionData?.session?.meeting_id || roomId || 'HC-MEET';
        const safeTitle = (sessionData?.session?.title || 'Session').replace(/[^a-zA-Z0-9_-]/g, '_');
        const timestamp = new Date().toISOString().slice(0, 10);
        const fileName = `Hadescore_Meet_${meetingId}_${safeTitle}_${timestamp}.webm`;

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 10000);

        try {
          await api.post(`meet/room/${roomId}/recording-status`, { has_recording: true });
        } catch (statusErr) {
          console.warn('Could not update recording status:', statusErr);
        }

        toast.success(`Meeting recording downloaded: ${fileName}`);
        recordedChunksRef.current = [];
      };

      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordingDuration(0);
      recordingDurationRef.current = 0;
      toast.success('Session recording started.');
    } catch (err: any) {
      console.error('Recording initialization error:', err);
      toast.error('Unable to start recording: ' + (err.message || 'Unknown error'));
    }
  };

  const handleStopRecording = async (): Promise<void> => {
    return new Promise<void>((resolve) => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
      if (recordingAnimFrameRef.current) {
        cancelAnimationFrame(recordingAnimFrameRef.current);
        recordingAnimFrameRef.current = null;
      }
      highpassProcessorRef.current = null;

      recordingVideoCacheRef.current.forEach((el) => {
        try { el.srcObject = null; } catch {}
      });
      recordingVideoCacheRef.current.clear();
      recordingConnectedAudioTracksRef.current.clear();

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
    if (recordingAnimFrameRef.current) {
      cancelAnimationFrame(recordingAnimFrameRef.current);
      recordingAnimFrameRef.current = null;
    }
    recordingVideoCacheRef.current.forEach((el) => {
      try { el.srcObject = null; } catch {}
    });
    recordingVideoCacheRef.current.clear();
    recordingConnectedAudioTracksRef.current.clear();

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
      <div className="h-screen w-screen bg-[#f0f6fc] flex flex-col items-center justify-center text-[#0f172a] select-none">
        <div className="w-10 h-10 border-3 border-[#0052FF] border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="text-base font-bold tracking-wide text-[#0f172a]">Connecting to Hadescore Meet</h2>
        <p className="text-xs text-[#6b7280] mt-1">Verifying cryptographic authorization</p>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: Guest Knock Form (When unauthenticated or external guest visits the link)
  // ─────────────────────────────────────────────────────────────────────────────
  if (isGuestMode && !sessionData) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#f0f6fc] flex flex-col items-center justify-center p-4 sm:p-6 text-[#0f172a] select-none">
        <div className="max-w-md w-full bg-white border border-[#e2e8f0] rounded-3xl p-6 sm:p-8 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-[#f1f5f9] border border-[#e2e8f0] flex items-center justify-center mx-auto mb-4 text-[#0052FF]">
            <Users className="w-7 h-7" />
          </div>

          <div className="text-center mb-6">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0052FF] block mb-1">
              Guest Access • Hadescore Meet
            </span>
            <h2 className="text-xl font-bold text-[#0f172a] leading-tight">
              {publicInfo?.title || 'Live Conference Room'}
            </h2>
            <p className="text-xs text-[#6b7280] mt-1.5 leading-relaxed">
              {publicInfo?.description || 'Ask to join this session. The host will review and admit you.'}
            </p>
          </div>

          <form onSubmit={handleGuestKnockSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#0f172a] mb-1.5">
                Your Full Name
              </label>
              <input
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Arun Kumar"
                className="w-full px-3.5 py-2.5 bg-white border border-[#e2e8f0] rounded-xl text-xs text-[#0f172a] placeholder-[#9ca3af] focus:outline-none focus:border-[#0052FF] focus:ring-1 focus:ring-[#0052FF] transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f172a] mb-1.5">
                Your Email Address
              </label>
              <input
                type="email"
                required
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="e.g. arun@gmail.com"
                className="w-full px-3.5 py-2.5 bg-white border border-[#e2e8f0] rounded-xl text-xs text-[#0f172a] placeholder-[#9ca3af] focus:outline-none focus:border-[#0052FF] focus:ring-1 focus:ring-[#0052FF] transition"
              />
            </div>

            <button
              type="submit"
              disabled={guestSubmitting}
              className="w-full py-3 px-4 bg-[#0052FF] hover:bg-[#0043d9] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition tracking-wide shadow-sm flex items-center justify-center space-x-2"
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

          <div className="mt-6 text-center pt-4 border-t border-[#e2e8f0]">
            <p className="text-[11px] text-[#6b7280]">
              Already enrolled student?{' '}
              <a href="/login" className="font-bold text-[#0052FF] hover:underline">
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
      <div className="min-h-[100dvh] w-full bg-[#f0f6fc] flex flex-col items-center justify-center p-4 sm:p-6 text-[#0f172a] select-none">
        <div className="max-w-md w-full bg-white border border-[#e2e8f0] rounded-2xl p-6 sm:p-8 text-center shadow-xl">
          <div className="w-14 h-14 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto mb-4 text-rose-600">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#0f172a] mb-2">Unable to Join Meeting</h2>
          <p className="text-xs text-[#6b7280] mb-6 leading-relaxed">{errorMsg}</p>
          <button
            onClick={handleExit}
            className="w-full py-3 px-4 bg-[#0052FF] hover:bg-[#0043d9] text-white rounded-xl text-xs font-bold transition tracking-wide shadow-sm"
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
      <div className="min-h-[100dvh] w-full bg-[#f0f6fc] text-[#0f172a] flex flex-col items-center justify-center p-4 sm:p-6 select-none overflow-y-auto">
        <div className="max-w-md w-full bg-white border border-[#e2e8f0] rounded-3xl p-6 sm:p-8 text-center shadow-xl space-y-5 my-auto">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-800">
            <Clock className="w-8 h-8 animate-pulse" />
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0052FF] block mb-1">
              Waiting for Host
            </span>
            <h2 className="text-xl font-bold text-[#0f172a] leading-tight">
              {sessionData?.session?.title || 'Meeting Session'}
            </h2>
            <p className="text-xs text-[#6b7280] mt-2 leading-relaxed">
              Please wait. The meeting host has received your request and will admit you shortly.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] text-xs text-center space-y-1 text-[#6b7280]">
            <div className="flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
              <span className="font-bold text-amber-800">Knocked / Pending Host Approval</span>
            </div>
          </div>

          <button
            onClick={handleExit}
            className="w-full py-2.5 px-4 bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#6b7280] hover:text-[#0f172a] rounded-xl text-xs font-bold transition border border-[#e2e8f0]"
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
      <div className="min-h-[100dvh] w-full bg-[#f0f6fc] text-[#0f172a] flex flex-col items-center justify-center p-3 sm:p-4 md:p-8 select-none overflow-y-auto">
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
            <div className="relative w-full aspect-video bg-[#f1f5f9] rounded-3xl overflow-hidden border-2 border-[#e2e8f0] shadow-lg flex items-center justify-center">
              {lobbyVideoEnabled && lobbyStream ? (
                <video ref={lobbyVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="w-20 h-20 rounded-full bg-white border-2 border-[#e2e8f0] flex items-center justify-center text-xl font-bold text-[#0052FF] shadow-sm">
                    {user?.first_name ? user.first_name[0] : 'H'}
                  </div>
                  <span className="text-xs text-[#64748b] font-medium">Camera is turned off</span>
                </div>
              )}

              {/* Lobby preview quick mic/camera toggles */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center space-x-3 bg-white/95 backdrop-blur-md px-4 py-2 rounded-full border border-[#e2e8f0] shadow-md">
                <button
                  onClick={() => setLobbyAudioEnabled((v) => !v)}
                  className={`p-2.5 rounded-full transition ${
                    lobbyAudioEnabled
                      ? 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a]'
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
                      ? 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a]'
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
                  className="w-full py-1.5 px-2 bg-white border border-[#e2e8f0] text-xs text-[#0f172a] rounded-xl focus:outline-none focus:border-[#0052FF]"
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
                  className="w-full py-1.5 px-2 bg-white border border-[#e2e8f0] text-xs text-[#0f172a] rounded-xl focus:outline-none focus:border-[#0052FF]"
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
          <div className="md:col-span-5 bg-white border border-[#e2e8f0] rounded-3xl p-6 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 text-[#0052FF] mb-3">
                <ShieldCheck className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-wider">Hadescore Meet</span>
              </div>
              <h1 className="text-xl font-bold text-[#0f172a] mb-2 leading-tight">
                {sessionData?.session?.title || 'Session Room'}
              </h1>
              <p className="text-xs text-[#6b7280] mb-6 line-clamp-3">
                {sessionData?.session?.description || 'Internal WebRTC live conference session.'}
              </p>

              <div className="space-y-3 mb-6 bg-[#f8fafc] p-4 rounded-2xl border border-[#e2e8f0] text-xs text-[#6b7280]">
                <div className="flex justify-between items-center">
                  <span>Room:</span>
                  <span className="font-bold text-emerald-600">
                    Active
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Joining As:</span>
                  <span className="font-bold text-[#0052FF] tracking-wide">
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
                className="w-full py-3.5 bg-[#0052FF] hover:bg-[#0043d9] text-white rounded-xl text-xs font-bold tracking-wide transition shadow-md shadow-[#0052FF]/20 cursor-pointer"
              >
                Join Meeting Now
              </button>
              <button
                onClick={handleExit}
                className="w-full py-2.5 bg-transparent hover:bg-[#f1f5f9] text-[#6b7280] hover:text-[#0f172a] rounded-xl text-xs font-semibold transition border border-[#e2e8f0]"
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
  const totalCount = peers.length + 1;

  return (
    <div className="relative h-[100dvh] w-screen bg-[#f0f6fc] text-[#0f172a] flex flex-col select-none overflow-hidden font-sans">
      {/* ── Network Interruption Auto-Recovery Overlay ── */}
      {!isConnected && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200">
          <div className="w-14 h-14 rounded-full border-4 border-[#0052FF]/30 border-t-[#0052FF] animate-spin mb-4" />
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
      <header className="h-14 px-3 sm:px-5 bg-white/95 backdrop-blur-md border-b border-[#e2e8f0] flex items-center justify-between z-20 flex-shrink-0 shadow-xs">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#0052FF] flex items-center justify-center font-bold text-white text-xs sm:text-sm shadow-xs flex-shrink-0">
            H
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5 sm:space-x-2">
              <h2 className="text-xs sm:text-sm font-bold text-[#0f172a] tracking-wide truncate max-w-[120px] sm:max-w-[200px] md:max-w-[320px]">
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
              <span className="font-mono text-[#0052FF] font-bold">{formatTimer(meetingDuration)}</span>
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
              className="hidden sm:flex items-center space-x-1 px-2.5 py-1 rounded-xl bg-white hover:bg-rose-50 border border-[#e2e8f0] text-xs font-semibold text-[#0f172a] shadow-xs transition cursor-pointer"
              title="Record this live session directly to video"
            >
              <Radio className="w-3.5 h-3.5 text-rose-600" />
              <span>Record</span>
            </button>
          ) : null}

          {/* Share Meeting Link */}
          <button
            onClick={() => setShowShareModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#0052FF] hover:bg-[#0043d9] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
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
              <div className="flex-1 h-full min-h-[220px] bg-[#f8fafc] rounded-2xl overflow-hidden border border-[#e2e8f0] relative flex items-center justify-center shadow-xs">
                {isScreenSharing && screenStream ? (
                  <video
                    ref={localScreenVideoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ imageRendering: 'crisp-edges' }}
                    className="w-full h-full object-contain"
                  />
                ) : screenSharer?.stream ? (
                  <video
                    ref={remoteScreenVideoRef}
                    autoPlay
                    playsInline
                    style={{ imageRendering: 'crisp-edges' }}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-xs text-[#6b7280]">Presenting display stream...</div>
                )}
                <div className="absolute top-3 left-3 px-3 py-1 rounded-xl bg-white/95 backdrop-blur-md text-[#0f172a] text-xs font-bold flex items-center space-x-1.5 border border-[#e2e8f0] shadow-xs">
                  <Monitor className="w-3.5 h-3.5 text-[#0052FF]" />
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
                    className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0 rounded-2xl bg-[#f8fafc] hover:bg-[#e2e8f0] border-2 border-dashed border-[#e2e8f0] flex flex-col items-center justify-center p-2 text-center transition cursor-pointer text-[#0052FF]"
                  >
                    <Users className="w-5 h-5 mb-1" />
                    <span className="text-xs font-bold text-[#0f172a]">+{hiddenCount} More</span>
                    <span className="text-[10px] text-[#64748b]">in attendance</span>
                  </button>
                )}
              </div>
            </div>
          ) : isWhiteboardOpen ? (
            /* Collaborative Whiteboard Canvas Mode */
            <div className="w-full h-full flex flex-col md:flex-row gap-2 sm:gap-3">
              <div className="flex-1 h-full min-h-[300px] bg-white rounded-3xl overflow-hidden border border-[#e2e8f0] relative flex flex-col shadow-sm">
                {/* Whiteboard Controls Header */}
                <div className="h-12 px-3 sm:px-4 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center justify-between flex-shrink-0">
                  <div className="flex items-center space-x-2 sm:space-x-3">
                    <span className="text-xs font-bold text-[#0f172a] flex items-center space-x-1.5">
                      <PenTool className="w-4 h-4 text-[#0052FF]" />
                      <span>{isHost ? 'Live Whiteboard' : 'Host Presentation Board'}</span>
                    </span>

                    {/* Host Only Drawing Tools: Colors, Sizes, Eraser */}
                    {isHost && (
                      <>
                        {/* Colors */}
                        <div className="flex items-center space-x-1.5 pl-2 sm:pl-3 border-l border-[#e2e8f0]">
                          {['#0f172a', '#0052FF', '#dc2626', '#2563eb', '#16a34a'].map((c) => (
                            <button
                              key={c}
                              onClick={() => {
                                setWhiteboardColor(c);
                                setWhiteboardEraser(false);
                              }}
                              className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                                whiteboardColor === c && !whiteboardEraser ? 'scale-125 ring-2 ring-offset-1 ring-[#0052FF]' : 'hover:scale-110'
                              }`}
                              style={{ backgroundColor: c }}
                              title={`Color ${c}`}
                            />
                          ))}
                        </div>

                        {/* Size Selector */}
                        <div className="hidden sm:flex items-center space-x-1 pl-2 border-l border-[#e2e8f0]">
                          {[2, 4, 8].map((s) => (
                            <button
                              key={s}
                              onClick={() => setWhiteboardSize(s)}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                                whiteboardSize === s ? 'bg-[#0052FF] text-white' : 'bg-white border border-[#e2e8f0] text-[#6b7280]'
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
                            whiteboardEraser ? 'bg-[#0052FF] text-white' : 'bg-white hover:bg-[#e2e8f0] text-[#6b7280] border border-[#e2e8f0]'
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
                        className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-[#e2e8f0] text-[11px] font-bold transition flex items-center space-x-1 cursor-pointer"
                        title="Clear Board"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span className="hidden sm:inline">Clear</span>
                      </button>
                    )}
                    <button
                      onClick={downloadWhiteboardSnapshot}
                      className="px-2 py-1 rounded-lg bg-white hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0] text-[11px] font-bold transition flex items-center space-x-1 cursor-pointer"
                      title="Save Whiteboard Snapshot as PNG"
                    >
                      <Download className="w-3 h-3 text-[#0052FF]" />
                      <span className="hidden sm:inline">Export</span>
                    </button>
                    <button
                      onClick={() => setIsWhiteboardOpen(false)}
                      className="p-1 rounded-lg hover:bg-[#e2e8f0] text-[#6b7280] transition cursor-pointer"
                      title="Close Whiteboard"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Canvas Area: Strictly Host Drawing Only */}
                <div
                  ref={whiteboardContainerRef}
                  className={`flex-1 w-full h-full relative bg-[#f0f6fc] touch-none overflow-hidden ${isHost ? 'cursor-crosshair' : 'cursor-default'}`}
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
                    className="w-36 sm:w-48 md:w-full h-28 sm:h-36 flex-shrink-0 rounded-2xl bg-[#f8fafc] hover:bg-[#e2e8f0] border-2 border-dashed border-[#e2e8f0] flex flex-col items-center justify-center p-2 text-center transition cursor-pointer text-[#0052FF]"
                  >
                    <Users className="w-5 h-5 mb-1" />
                    <span className="text-xs font-bold text-[#0f172a]">+{hiddenCount} More</span>
                    <span className="text-[10px] text-[#64748b]">in attendance</span>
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
                  className="p-4 rounded-2xl bg-[#f8fafc] hover:bg-[#e2e8f0] border-2 border-dashed border-[#e2e8f0] flex flex-col items-center justify-center space-y-1.5 transition text-[#0052FF] cursor-pointer shadow-xs group"
                >
                  <div className="w-12 h-12 rounded-full bg-white border border-[#e2e8f0] flex items-center justify-center text-[#0052FF] group-hover:scale-105 transition shadow-xs">
                    <Users className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-[#0f172a]">+{hiddenCount} More in Class</span>
                  <span className="text-[10px] text-[#64748b]">Click to view full attendee roster</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── Slide-Out Drawers (Chat & Participants) ── */}
        {activeDrawer !== 'none' && (
          <aside className="fixed sm:static inset-y-0 right-0 w-full sm:w-80 md:w-96 bg-white border-l border-[#e2e8f0] flex flex-col z-50 sm:z-30 shadow-2xl sm:shadow-xl animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="h-14 px-5 border-b border-[#e2e8f0] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {activeDrawer === 'chat' && <MessageSquare className="w-4 h-4 text-[#0052FF]" />}
                {activeDrawer === 'participants' && <Users className="w-4 h-4 text-[#0052FF]" />}
                <h3 className="text-sm font-bold text-[#0f172a] tracking-wide">
                  {activeDrawer === 'chat' ? 'Meeting Chat' : `Participants (${totalCount})`}
                </h3>
              </div>
              <button
                onClick={() => setActiveDrawer('none')}
                className="p-1 rounded-lg text-[#6b7280] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition"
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
                      <MessageSquare className="w-8 h-8 text-[#e2e8f0] mb-2" />
                      <span>No messages yet. Send a query to the room.</span>
                    </div>
                  ) : (
                    chatMessages.map((msg) => (
                      <div key={msg.id} className="text-xs space-y-1">
                        <div className="flex items-center justify-between text-[#6b7280]">
                          <span className="font-bold text-[#0f172a] flex items-center space-x-1">
                            <span>{msg.senderName}</span>
                            {msg.isHost && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] bg-[#0052FF] text-white font-bold ml-1">
                                HOST
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] text-[#9ca3af]">
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] text-[#0f172a] leading-relaxed">
                          {msg.message}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-3 border-t border-[#e2e8f0] bg-[#f8fafc] flex items-center space-x-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type message..."
                    className="flex-1 py-2 px-3 bg-white border border-[#e2e8f0] text-xs text-[#0f172a] rounded-xl focus:outline-none focus:border-[#0052FF]"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    className="p-2 rounded-xl bg-[#0052FF] hover:bg-[#0043d9] text-white disabled:opacity-40 transition shadow-xs"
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
                          <div className="font-bold text-[#0f172a]">{req.userName}</div>
                          <div className="text-[10px] text-[#6b7280]">{req.userEmail}</div>
                        </div>
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={() => hostAdmitPeer(req.peerId)}
                            title="Admit"
                            className="p-1 rounded-lg bg-[#0052FF] text-white hover:bg-[#0043d9]"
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
                      className="w-full pl-9 pr-7 py-1.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-xs text-[#0f172a] placeholder-[#9ca3af] focus:outline-none focus:border-[#0052FF]"
                    />
                    <Users className="w-3.5 h-3.5 text-[#0052FF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    {participantSearch && (
                      <button
                        onClick={() => setParticipantSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-[#0f172a]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}

                {/* Local user row */}
                <div className="p-3 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-full bg-white border border-[#e2e8f0] flex items-center justify-center font-bold text-[#0052FF]">
                      {selfName[0]}
                    </div>
                    <div>
                      <div className="font-bold text-[#0f172a] flex items-center space-x-1">
                        <span>{selfName}</span>
                        <span className="text-[10px] text-[#0052FF] font-bold">(You)</span>
                        {isHost && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] bg-[#0052FF] text-white font-bold uppercase shadow-2xs">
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
                      <div key={peer.peerId} className="p-3 rounded-2xl bg-white border border-[#e2e8f0] flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-8 h-8 rounded-full bg-[#f1f5f9] border border-[#e2e8f0] flex items-center justify-center font-bold text-[#0043d9]">
                            {(peerDisplayName[0] || 'P').toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-[#0f172a] flex items-center space-x-1">
                              <span>{peerDisplayName}</span>
                              {peer.isHost && (
                                <span className="px-1.5 py-0.5 rounded text-[8px] bg-[#0052FF] text-white font-bold uppercase shadow-2xs">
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
                            <div className="flex items-center space-x-1 ml-2 border-l border-[#e2e8f0] pl-2">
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
      <footer className="h-16 sm:h-18 px-2 sm:px-6 bg-white/95 backdrop-blur-md border-t border-[#e2e8f0] flex items-center justify-between z-30 flex-shrink-0 shadow-[0_-4px_20px_rgba(0,0,0,0.03)] w-full gap-2">
        <div className="hidden lg:flex items-center space-x-2 text-xs text-[#6b7280]">
          <ShieldCheck className="w-4 h-4 text-[#0052FF]" />
          <span>Hadescore Meet</span>
        </div>

        {/* Center Docked Meeting Action Buttons */}
        <div className="flex items-center space-x-1 sm:space-x-2 md:space-x-3 mx-auto overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] py-1 px-1 max-w-[calc(100vw-85px)] sm:max-w-none">
          {/* Microphone Button (Auto-Detects Inserted Device: Bluetooth, Earphones, or Default Mic) */}
          <button
            onClick={toggleAudio}
            className={`p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer flex items-center justify-center shrink-0 ${
              audioEnabled
                ? 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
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
                <Headphones className="w-4 h-4 sm:w-5 sm:h-5 text-[#0052FF]" />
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
            className={`p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer flex items-center justify-center shrink-0 ${
              isSpeakerMuted
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
                : 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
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
            className={`p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer flex items-center justify-center shrink-0 ${
              videoEnabled
                ? 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
                : 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
            }`}
            title={videoEnabled ? 'Stop Camera' : 'Start Camera'}
          >
            {videoEnabled ? <Video className="w-4 h-4 sm:w-5 sm:h-5" /> : <VideoOff className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          {/* Screen Share Button (Hidden on Mobile) */}
          <button
            onClick={toggleScreenShare}
            className={`hidden sm:flex p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer shrink-0 ${
              isScreenSharing
                ? 'bg-[#0052FF] text-white ring-2 ring-[#0052FF]'
                : 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
            }`}
            title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
          >
            <Monitor className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Interactive Whiteboard Button - STRICTLY HOST & ADMIN ONLY */}
          {isHost && (
            <button
              onClick={() => setIsWhiteboardOpen(!isWhiteboardOpen)}
              className={`p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer shrink-0 ${
                isWhiteboardOpen
                  ? 'bg-[#0052FF] text-white ring-2 ring-[#0052FF]'
                  : 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
              }`}
              title={isWhiteboardOpen ? 'Close Whiteboard' : 'Open Whiteboard (Host Only)'}
            >
              <PenTool className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          {/* Raise Hand Button */}
          <button
            onClick={toggleHandRaise}
            className={`p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer shrink-0 ${
              isHandRaised
                ? 'bg-amber-600 text-white ring-2 ring-amber-500'
                : 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
            }`}
            title={isHandRaised ? 'Lower Hand' : 'Raise Hand'}
          >
            <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Floating Emoji Reactions Picker */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowReactionsPicker(!showReactionsPicker)}
              className={`p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer flex items-center justify-center shrink-0 ${
                showReactionsPicker
                  ? 'bg-[#0052FF] text-white'
                  : 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
              }`}
              title="React to Speaker (Live Floating Reactions)"
            >
              <Smile className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Reactions Horizontal Popover Menu */}
            {showReactionsPicker && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-50 bg-white border border-[#e2e8f0] rounded-2xl p-1.5 shadow-2xl flex items-center space-x-1 animate-in fade-in zoom-in-95 duration-150">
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
            className={`relative p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer shrink-0 ${
              activeDrawer === 'chat'
                ? 'bg-[#0052FF] text-white'
                : 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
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
            className={`relative p-1.5 sm:p-2.5 md:p-3 rounded-xl transition cursor-pointer shrink-0 ${
              activeDrawer === 'participants'
                ? 'bg-[#0052FF] text-white'
                : 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0f172a] border border-[#e2e8f0]'
            }`}
            title="Participant Roster"
          >
            <Users className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="absolute -top-1 -right-1 px-1 sm:px-1.5 py-0.2 bg-[#e2e8f0] text-[#0043d9] text-[9px] sm:text-[10px] font-bold rounded-full">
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
                className="hidden sm:inline-block py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-xl bg-white hover:bg-[#f1f5f9] text-xs font-bold text-[#0f172a] border border-[#e2e8f0] transition shadow-xs cursor-pointer"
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
          <div className="max-w-md w-full bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[#0f172a] mb-2">End Meeting for Everyone?</h3>
            <p className="text-xs text-[#6b7280] leading-relaxed mb-6">
              This action will terminate the WebRTC session, disconnect all active students, and finalize attendance logs for this conference.
            </p>
            <div className="flex items-center justify-end space-x-3">
              <button
                onClick={() => setShowEndModal(false)}
                className="py-2 px-4 rounded-xl bg-[#f1f5f9] hover:bg-[#e2e8f0] text-xs font-semibold text-[#0f172a] transition border border-[#e2e8f0]"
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
          <div className="max-w-md w-full bg-white border border-[#e2e8f0] rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-[#0052FF]">
                <Share2 className="w-5 h-5 text-[#0052FF]" />
                <h3 className="text-base font-bold text-[#0f172a]">Share Meeting Link</h3>
              </div>
              <button
                onClick={() => setShowShareModal(false)}
                className="p-1 rounded-lg hover:bg-[#f1f5f9] text-[#6b7280] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#6b7280] leading-relaxed">
              Send this single link to students or attendees to let them join or knock for admission from any phone, laptop, or browser.
            </p>

            {/* ONE SINGLE Direct Share Link Box */}
            <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-3">
              <label className="text-[11px] font-bold text-[#0f172a] flex items-center justify-between">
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
                  className="flex-1 px-3 py-2 bg-white border border-[#e2e8f0] rounded-xl text-xs text-[#0f172a] font-mono select-all focus:outline-none"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(universalShareUrl);
                    setCopiedLink(true);
                    toast.success('Meeting link copied to clipboard!');
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="px-3.5 py-2 bg-[#0052FF] hover:bg-[#0043d9] text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer shadow-xs"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>

              {/* Quick WhatsApp Share Action */}
              <div className="pt-2 flex items-center justify-between border-t border-[#e2e8f0]">
                <span className="text-[11px] text-[#64748b]">Direct invite options:</span>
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
                className="w-full py-2.5 bg-[#0052FF] hover:bg-[#0043d9] text-white rounded-xl text-xs font-bold transition tracking-wide cursor-pointer shadow-sm"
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
                className="flex items-center space-x-2 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-full shadow-lg border border-[#e2e8f0] animate-in fade-in slide-in-from-bottom-6 duration-300"
              >
                {icon}
                <span className="text-[11px] font-bold text-[#0f172a]">{r.senderName}</span>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default MeetRoom;