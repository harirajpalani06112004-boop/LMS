import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  Play, Pause, Volume2, Volume1, VolumeX, 
  Maximize, Minimize, PictureInPicture2, Loader2, Check, AlertCircle, Lock, ShieldCheck,
  RotateCcw, RotateCw, Settings, SkipForward, Music, Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { getBaseURL } from '../services/api';
import { useBranding } from '../hooks/useBranding';
import { downloadFileDirectly } from '../utils/downloadHelper';
import toast from 'react-hot-toast';

interface UniversalVideoPlayerProps {
  src: string;
  className?: string;
  poster?: string;
  title?: string;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  onTimeUpdate?: (e: React.SyntheticEvent<HTMLVideoElement, Event>) => void;
  onEnded?: () => void;
  onLoadedMetadata?: (e: React.SyntheticEvent<HTMLVideoElement, Event>) => void;
  playbackSpeed?: number;
  onSpeedChange?: (speed: number) => void;
  autoPlay?: boolean;
  disableForwardSeeking?: boolean;
  initialResumeTime?: number;
  onNextLesson?: () => void;
  hasNextLesson?: boolean;
  nextLessonTitle?: string;
}

function parseVideoSource(srcStr: string) {
  if (!srcStr || typeof srcStr !== 'string') return { type: 'empty', url: '' };

  const trimmed = srcStr.trim();

  // 1. Google Drive -> Stream via high-performance backend proxy for custom Hadescore Cyber UI
  const driveMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (trimmed.includes('drive.google.com') || driveMatch) {
    const fileId = driveMatch ? driveMatch[1] : '';
    const apiBase = getBaseURL().replace(/\/+$/, '');
    const streamProxyUrl = fileId ? `${apiBase}/videos/stream/?id=${fileId}` : trimmed;
    return { type: 'video', url: streamProxyUrl };
  }

  // 2. YouTube
  const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  if (trimmed.includes('youtube.com') || trimmed.includes('youtu.be') || ytMatch) {
    const ytId = ytMatch ? ytMatch[1] : '';
    const embedUrl = ytId ? `https://www.youtube.com/embed/${ytId}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1` : trimmed;
    return { type: 'iframe', url: embedUrl };
  }

  // 3. Vimeo
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:.*\/)?([0-9]+)/);
  if (trimmed.includes('vimeo.com') || vimeoMatch) {
    const vimeoId = vimeoMatch ? vimeoMatch[1] : '';
    const embedUrl = vimeoId ? `https://player.vimeo.com/video/${vimeoId}?autoplay=1&title=0&byline=0` : trimmed;
    return { type: 'iframe', url: embedUrl };
  }

  // 4. Cloudflare R2 .r2.dev URL -> Direct high-speed CDN playback
  if (trimmed.includes('.r2.dev/')) {
    return { type: 'video', url: trimmed };
  }

  // 5. Relative /media/ path -> Prepend backend server host
  if (trimmed.startsWith('/media/')) {
    const apiBase = getBaseURL().replace(/\/api\/?$/, '').replace(/\/+$/, '');
    return { type: 'video', url: `${apiBase}${trimmed}` };
  }

  // 6. Relative /courses/ or /uploads/ path -> Direct local static asset
  if (trimmed.startsWith('/courses/') || trimmed.startsWith('/uploads/')) {
    return { type: 'video', url: trimmed };
  }

  // 7. Video Stream ID (non-URL string like "d3a4b..." or "cf-stream-...")
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('/')) {
    return { type: 'iframe', url: `https://iframe.videodelivery.net/${trimmed}?preload=true&autoplay=true` };
  }

  // 8. Direct Video File URL (MP4, WebM, CDN link, etc.)
  return { type: 'video', url: trimmed };
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);

  if (hrs > 0) {
    const remainMins = mins % 60;
    return `${hrs}:${remainMins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export type VideoQuality = 'Auto' | '1080p' | '720p' | '480p' | '360p';

const QUALITY_OPTIONS: { label: string; value: VideoQuality; badge?: string }[] = [
  { label: 'Auto (Recommended)', value: 'Auto' },
  { label: '1080p', value: '1080p', badge: 'HD' },
  { label: '720p', value: '720p', badge: 'HD' },
  { label: '480p', value: '480p' },
  { label: '360p', value: '360p', badge: 'Saver' },
];

export const UniversalVideoPlayer: React.FC<UniversalVideoPlayerProps> = ({
  src,
  className = "w-full h-full object-cover",
  poster,
  title,
  videoRef: externalRef,
  onTimeUpdate,
  onEnded,
  onLoadedMetadata,
  playbackSpeed = 1,
  onSpeedChange,
  autoPlay = false,
  disableForwardSeeking = false,
  initialResumeTime = 0,
  onNextLesson,
  hasNextLesson = false,
  nextLessonTitle,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoElement = externalRef || internalVideoRef;

  const parsed = parseVideoSource(src);
  const { branding } = useBranding();

  const { user: authUser } = useSelector((state: RootState) => state.auth);
  const localUser = (() => {
    try {
      const stored = localStorage.getItem('user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  })();
  const user = authUser || localUser;
  const userEmail = user?.email || (user as any)?.username || 'student@hadescoretech.com';
  const userName = user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : (userEmail.split('@')[0] || 'Student');
  const watermarkText = `${userName} • ${userEmail} • ID:${user?.id || 'HC'}`;

  // Player States
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [activeStreamUrl, setActiveStreamUrl] = useState(parsed.url);
  const [usedProxyFallback, setUsedProxyFallback] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const isAudioMedia = /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus)(\?|$)/i.test(parsed.url || '');

  useEffect(() => {
    setActiveStreamUrl(parsed.url);
    setUsedProxyFallback(false);
    setPlaybackError(null);
    setIsPlaying(false);
    setIsBuffering(false);
  }, [parsed.url]);

  // HUD & Double-Tap Seek Feedback States
  const [hudFeedback, setHudFeedback] = useState<{ icon: React.ReactNode; text: string } | null>(null);
  const hudTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [doubleTapFeedback, setDoubleTapFeedback] = useState<{ side: 'left' | 'right' } | null>(null);
  const doubleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' }>({ time: 0, side: 'left' });
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showHud = (text: string, icon: React.ReactNode) => {
    setHudFeedback({ text, icon });
    if (hudTimeoutRef.current) clearTimeout(hudTimeoutRef.current);
    hudTimeoutRef.current = setTimeout(() => setHudFeedback(null), 900);
  };
  const [currentQuality, setCurrentQuality] = useState<VideoQuality>(() => {
    try {
      return (localStorage.getItem('preferred_video_quality') as VideoQuality) || 'Auto';
    } catch {
      return 'Auto';
    }
  });
  const [currentSpeed, setCurrentSpeed] = useState(playbackSpeed);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<number>(0);
  const [isScrubbing, setIsScrubbing] = useState(false);

  // Maximum Watched Tracking for Anti-Skipping Enforcement
  const maxWatchedRef = useRef<number>(initialResumeTime || 0);
  const [maxWatchedTime, setMaxWatchedTime] = useState<number>(initialResumeTime || 0);
  const [lockWarning, setLockWarning] = useState<string | null>(null);
  const lockWarningTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerLockWarning = () => {
    setLockWarning("Forward skipping is locked. Please listen to the entire lesson to complete it.");
    if (lockWarningTimeoutRef.current) clearTimeout(lockWarningTimeoutRef.current);
    lockWarningTimeoutRef.current = setTimeout(() => {
      setLockWarning(null);
    }, 3000);
  };

  useEffect(() => {
    if (!disableForwardSeeking) {
      maxWatchedRef.current = 999999;
      setMaxWatchedTime(999999);
    } else if (initialResumeTime > maxWatchedRef.current) {
      maxWatchedRef.current = initialResumeTime;
      setMaxWatchedTime(initialResumeTime);
    }
  }, [disableForwardSeeking, initialResumeTime]);

  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrubBarRef = useRef<HTMLDivElement>(null);

  // Sync external speed changes
  useEffect(() => {
    setCurrentSpeed(playbackSpeed);
    if (videoElement.current) {
      videoElement.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, videoElement]);

  // Handle Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Controls Auto-Hide timer
  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        if (!showSpeedMenu && !showQualityMenu && !isScrubbing) {
          setShowControls(false);
        }
      }, 2500);
    }
  }, [isPlaying, showSpeedMenu, showQualityMenu, isScrubbing]);

  const handleMouseMove = () => {
    resetControlsTimeout();
  };

  const handleMouseLeave = () => {
    if (isPlaying && !showSpeedMenu && !showQualityMenu && !isScrubbing) {
      setShowControls(false);
    }
  };

  // Play / Pause Toggle with replay-from-end support
  const togglePlay = () => {
    const el = videoElement.current;
    if (!el) return;

    if (el.paused || el.ended) {
      if (el.ended || el.currentTime >= (el.duration || 1) - 0.5) {
        el.currentTime = 0;
      }
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
    resetControlsTimeout();
  };

  // Seek Relative with strict forward protection
  const seekRelative = (delta: number) => {
    const el = videoElement.current;
    if (!el) return;

    const currentDuration = isFinite(el.duration) && el.duration > 0
      ? el.duration
      : el.seekable && el.seekable.length > 0
      ? el.seekable.end(el.seekable.length - 1)
      : (isFinite(duration) && duration > 0 ? duration : 999999);

    const target = el.currentTime + delta;

    if (delta > 0 && disableForwardSeeking) {
      if (target > maxWatchedRef.current + 0.5) {
        el.currentTime = maxWatchedRef.current;
        triggerLockWarning();
        resetControlsTimeout();
        return;
      }
    }

    el.currentTime = Math.max(0, Math.min(currentDuration, target));
    setCurrentTime(el.currentTime);
    resetControlsTimeout();
  };

  // Volume & Mute
  const handleVolumeChange = (newVol: number) => {
    const el = videoElement.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(1, newVol));
    el.volume = clamped;
    setVolume(clamped);
    if (clamped === 0) {
      el.muted = true;
      setIsMuted(true);
    } else if (isMuted) {
      el.muted = false;
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    const el = videoElement.current;
    if (!el) return;
    if (isMuted) {
      el.muted = false;
      setIsMuted(false);
      el.volume = volume || 0.5;
    } else {
      el.muted = true;
      setIsMuted(true);
    }
  };

  // Speed Handler
  const handleSpeedSelect = (speed: number) => {
    const el = videoElement.current;
    if (el) el.playbackRate = speed;
    setCurrentSpeed(speed);
    setShowSpeedMenu(false);
    if (onSpeedChange) onSpeedChange(speed);
  };

  // Quality Handler
  const handleQualitySelect = (quality: VideoQuality) => {
    setCurrentQuality(quality);
    setShowQualityMenu(false);
    setShowSpeedMenu(false);
    try {
      localStorage.setItem('preferred_video_quality', quality);
    } catch {}

    const el = videoElement.current;
    if (el) {
      const curTime = el.currentTime;
      const wasPlaying = !el.paused;

      if ((el as any).hls) {
        const hls = (el as any).hls;
        if (quality === 'Auto') {
          hls.currentLevel = -1;
        } else {
          const targetHeight = parseInt(quality, 10);
          const levelIdx = hls.levels?.findIndex((lvl: any) => lvl.height === targetHeight);
          if (levelIdx !== -1 && levelIdx !== undefined) {
            hls.currentLevel = levelIdx;
          }
        }
      }

      setTimeout(() => {
        if (el) {
          el.currentTime = curTime;
          if (wasPlaying) el.play().catch(() => {});
        }
      }, 50);
    }
    toast.success(`Video quality switched to ${quality}`, { id: 'v-quality', duration: 1500 });
  };

  // Fullscreen Handler
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Picture in Picture
  const togglePiP = async () => {
    const el = videoElement.current;
    if (!el) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await el.requestPictureInPicture();
      }
    } catch {}
  };

  // Scrub bar interactions with strict forward bounds
  const handleScrubMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrubBarRef.current) return;
    const rect = scrubBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));

    const currentDuration = isFinite(duration) && duration > 0
      ? duration
      : isFinite(videoElement.current?.duration || 0) && (videoElement.current?.duration || 0) > 0
      ? videoElement.current!.duration
      : videoElement.current?.seekable && videoElement.current.seekable.length > 0
      ? videoElement.current.seekable.end(videoElement.current.seekable.length - 1)
      : 0;

    if (currentDuration > 0) {
      const targetTime = pos * currentDuration;
      setHoverPos(pos * 100);
      setHoverTime(targetTime);

      if (isScrubbing && videoElement.current) {
        if (disableForwardSeeking && targetTime > maxWatchedRef.current + 1) {
          videoElement.current.currentTime = maxWatchedRef.current;
          triggerLockWarning();
        } else {
          videoElement.current.currentTime = targetTime;
          setCurrentTime(targetTime);
        }
      }
    }
  };

  const handleScrubClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrubBarRef.current || !videoElement.current) return;
    const rect = scrubBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));

    const currentDuration = isFinite(duration) && duration > 0
      ? duration
      : isFinite(videoElement.current.duration) && videoElement.current.duration > 0
      ? videoElement.current.duration
      : videoElement.current.seekable && videoElement.current.seekable.length > 0
      ? videoElement.current.seekable.end(videoElement.current.seekable.length - 1)
      : 0;

    if (currentDuration <= 0) return;

    const targetTime = pos * currentDuration;

    if (disableForwardSeeking && targetTime > maxWatchedRef.current + 1) {
      videoElement.current.currentTime = maxWatchedRef.current;
      triggerLockWarning();
      return;
    }
    videoElement.current.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  // Double-tap Seek Handler (YouTube Style 10s Skip)
  const handleZoneTap = (side: 'left' | 'right') => {
    const now = Date.now();
    const diff = now - lastTapRef.current.time;

    if (diff < 320 && lastTapRef.current.side === side) {
      // Double tap confirmed! Cancel any single tap toggle
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      lastTapRef.current = { time: 0, side };

      if (side === 'left') {
        seekRelative(-10);
        setDoubleTapFeedback({ side: 'left' });
        showHud('10s Rewind', <RotateCcw size={15} />);
      } else {
        seekRelative(10);
        setDoubleTapFeedback({ side: 'right' });
        showHud('10s Forward', <RotateCw size={15} />);
      }

      if (doubleTapTimerRef.current) clearTimeout(doubleTapTimerRef.current);
      doubleTapTimerRef.current = setTimeout(() => {
        setDoubleTapFeedback(null);
      }, 700);
    } else {
      lastTapRef.current = { time: now, side };
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = setTimeout(() => {
        togglePlay();
      }, 260);
    }
  };

  // Keyboard Shortcuts (YouTube & Udemy Style: Space/K=Play, J/L=Seek, M=Mute, F=Fullscreen, N=Next)
  const handleKeyDown = useCallback((e: KeyboardEvent | React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }

    const key = e.key.toLowerCase();
    if (key === ' ' || key === 'k') {
      e.preventDefault();
      togglePlay();
      showHud(isPlaying ? 'Paused' : 'Playing', isPlaying ? <Pause size={15} /> : <Play size={15} fill="currentColor" />);
    } else if (key === 'j' || e.key === 'ArrowLeft') {
      e.preventDefault();
      seekRelative(-10);
      showHud('10s Rewind', <RotateCcw size={15} />);
    } else if (key === 'l' || e.key === 'ArrowRight') {
      e.preventDefault();
      seekRelative(10);
      showHud('10s Forward', <RotateCw size={15} />);
    } else if (key === 'm') {
      e.preventDefault();
      toggleMute();
      showHud(isMuted ? 'Unmuted' : 'Muted', isMuted ? <Volume2 size={15} /> : <VolumeX size={15} />);
    } else if (key === 'f') {
      e.preventDefault();
      toggleFullscreen();
      showHud('Fullscreen', <Maximize size={15} />);
    } else if (key === 'n') {
      if (onNextLesson) {
        e.preventDefault();
        onNextLesson();
        showHud('Next Lesson', <SkipForward size={15} />);
      }
    }
  }, [isPlaying, isMuted, onNextLesson, duration]);

  // Window-level key listener when video player is visible in viewport
  useEffect(() => {
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const inView = rect.top < window.innerHeight && rect.bottom > 0;
      if (!inView) return;
      handleKeyDown(e);
    };
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [handleKeyDown]);

  // Native Video Event Listeners
  const handleTimeUpdateInternal = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    const el = videoElement.current;
    if (el) {
      const current = el.currentTime;

      // Ensure duration is populated if initially Infinity (e.g. MediaRecorder WebM)
      if (!isFinite(duration) || duration <= 0) {
        if (isFinite(el.duration) && el.duration > 0) {
          setDuration(el.duration);
        } else if (el.seekable && el.seekable.length > 0) {
          const sEnd = el.seekable.end(el.seekable.length - 1);
          if (isFinite(sEnd) && sEnd > 0) setDuration(sEnd);
        }
      }

      // Strict enforcement: if user attempts skipping ahead of max watched time
      if (disableForwardSeeking && current > maxWatchedRef.current + 2) {
        el.currentTime = maxWatchedRef.current;
        triggerLockWarning();
        return;
      }

      if (current > maxWatchedRef.current) {
        maxWatchedRef.current = current;
        setMaxWatchedTime(current);
      }

      // Auto-bookmark video playback timestamp
      if (parsed.url && current > 5 && Math.floor(current) % 3 === 0) {
        try {
          localStorage.setItem(`v_bookmark_${parsed.url}`, String(current));
        } catch {}
      }

      setCurrentTime(current);
      if (el.buffered.length > 0) {
        setBuffered(el.buffered.end(el.buffered.length - 1));
      }
    }
    if (onTimeUpdate) onTimeUpdate(e);
  };

  const handleLoadedMetadataInternal = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    const el = videoElement.current;
    if (el) {
      const vidDuration = isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
      if (vidDuration > 0) {
        setDuration(vidDuration);
      } else if (el.seekable && el.seekable.length > 0) {
        const sEnd = el.seekable.end(el.seekable.length - 1);
        if (isFinite(sEnd) && sEnd > 0) setDuration(sEnd);
      }
      
      // Auto-resume from saved bookmark if available
      if (parsed.url) {
        const savedBookmark = localStorage.getItem(`v_bookmark_${parsed.url}`);
        if (savedBookmark && (!initialResumeTime || initialResumeTime < 2)) {
          const time = parseFloat(savedBookmark);
          if (time > 5 && (vidDuration === 0 || time < vidDuration - 10)) {
            el.currentTime = time;
            if (disableForwardSeeking) {
              maxWatchedRef.current = Math.max(maxWatchedRef.current, time);
              setMaxWatchedTime(Math.max(maxWatchedRef.current, time));
            }
          }
        }
      }

      if (initialResumeTime > 0) {
        if (vidDuration > 0 && initialResumeTime >= vidDuration - 2) {
          el.currentTime = 0;
          setCurrentTime(0);
        } else {
          el.currentTime = initialResumeTime;
          setCurrentTime(initialResumeTime);
        }
      } else {
        setCurrentTime(el.currentTime || 0);
      }
      el.playbackRate = currentSpeed;
    }
    if (onLoadedMetadata) onLoadedMetadata(e);
  };

  const handleDurationChange = () => {
    const el = videoElement.current;
    if (el && isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
  };

  if (parsed.type === 'empty' || !parsed.url) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-400 gap-2 p-6 rounded-2xl border border-slate-800">
        <AlertCircle size={28} className="text-slate-500" />
        <span className="text-xs font-semibold">No valid video stream URL provided.</span>
      </div>
    );
  }

  // Google Drive & External Iframes (YouTube, Vimeo, Video stream embed)
  if (parsed.type === 'gdrive' || parsed.type === 'iframe') {
    return (
      <div 
        ref={containerRef}
        className="relative w-full h-full bg-black overflow-hidden rounded-2xl border border-white/10 shadow-2xl group select-none"
      >
        {/* Stream Iframe with top cropping to remove drive/external headers & popout buttons */}
        <div className="absolute inset-0 overflow-hidden bg-black flex items-center justify-center">
          <iframe
            src={parsed.url}
            className="w-full border-0 absolute left-0"
            style={{
              top: parsed.type === 'gdrive' ? '-56px' : '0px',
              height: parsed.type === 'gdrive' ? 'calc(100% + 56px)' : '100%'
            }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            title={title || "Video Stream"}
          />
        </div>

        {/* Full-Width Top Shield to block external popouts & prompts */}
        <div 
          className="absolute top-0 inset-x-0 h-16 sm:h-20 z-30 pointer-events-auto cursor-default bg-transparent"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onTouchStart={(e) => { e.stopPropagation(); }}
        />

        {/* Dynamic Anti-Screen Recording Floating Watermark (Iframe) */}
        <motion.div
          animate={{
            left: ['8%', '75%', '30%', '68%', '12%', '55%', '8%'],
            top: ['10%', '20%', '75%', '48%', '35%', '82%', '10%'],
            opacity: [0.12, 0.20, 0.14, 0.22, 0.13, 0.18, 0.12]
          }}
          transition={{
            duration: 28,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute z-30 pointer-events-none select-none text-[10px] font-mono text-white/50 tracking-wider flex items-center gap-1 px-2 py-0.5 rounded bg-black/20 backdrop-blur-[1px] shadow-none"
        >
          <ShieldCheck size={11} className="text-white/40" />
          <span className="font-normal text-white/50">{watermarkText}</span>
        </motion.div>

        {/* Sleek Title Bar overlay */}
        {title && (
          <div className="absolute top-0 inset-x-0 p-3.5 bg-gradient-to-b from-black/90 via-black/50 to-transparent pointer-events-none z-20 flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-white/10 text-white/90 border border-white/15">
              Lesson Stream
            </span>
            <h3 className="text-xs font-bold text-white drop-shadow-md truncate max-w-md">{title}</h3>
          </div>
        )}

        {/* Cyber Custom Fullscreen Button */}
        <div className="absolute bottom-3 right-3 z-30 opacity-80 group-hover:opacity-100 transition-opacity">
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-black/70 hover:bg-white/20 border border-white/20 text-white backdrop-blur-md transition-all shadow-lg hover:scale-105 cursor-pointer"
            title="Toggle Fullscreen"
          >
            <Maximize size={16} />
          </button>
        </div>
      </div>
    );
  }

  // HTML5 Custom Cyber Video Player
  const progressPercent = isFinite(duration) && duration > 0 ? (currentTime / duration) * 100 : 0;
  const maxWatchedPercent = isFinite(duration) && duration > 0 ? (maxWatchedTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      data-protected-video="true"
      onKeyDown={handleKeyDown}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); return false; }}
      onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); return false; }}
      className={`relative w-full h-full bg-black overflow-hidden group select-none focus:outline-none ${className}`}
    >
      {/* Dynamic Anti-Screen Recording Floating Watermark (HTML5) */}
      <motion.div
        animate={{
          left: ['8%', '75%', '30%', '68%', '12%', '55%', '8%'],
          top: ['10%', '20%', '75%', '48%', '35%', '82%', '10%'],
          opacity: [0.15, 0.25, 0.16, 0.26, 0.15, 0.22, 0.15]
        }}
        transition={{
          duration: 28,
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className="absolute z-30 pointer-events-none select-none text-[10px] font-mono text-white/60 tracking-wider flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/40 backdrop-blur-[2px] shadow-sm border border-white/10"
      >
        <ShieldCheck size={12} className="text-emerald-400/70" />
        <span className="font-semibold text-white/60">{watermarkText}</span>
      </motion.div>

      {/* YouTube-Style Double-Tap Left/Right 10s Seek Zones with Ripple Animation */}
      <div className="absolute inset-0 z-10 flex select-none pointer-events-auto">
        {/* Left 42% Zone (Rewind 10s on double-tap) */}
        <div
          className="w-[42%] h-full cursor-pointer relative flex items-center justify-center overflow-hidden"
          onClick={() => handleZoneTap('left')}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
        >
          <AnimatePresence>
            {doubleTapFeedback?.side === 'left' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.3 }}
                transition={{ duration: 0.22 }}
                className="w-24 h-24 rounded-full bg-white/25 backdrop-blur-md flex flex-col items-center justify-center text-white border border-white/40 shadow-2xl pointer-events-none"
              >
                <RotateCcw size={26} className="text-amber-400 mb-0.5" />
                <span className="text-[10px] font-black tracking-wider">10 SECONDS</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Center 16% Zone (Play/Pause on click, Fullscreen on double-click) */}
        <div
          className="w-[16%] h-full cursor-pointer"
          onClick={togglePlay}
          onDoubleClick={toggleFullscreen}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
        />

        {/* Right 42% Zone (Fast Forward 10s on double-tap) */}
        <div
          className="w-[42%] h-full cursor-pointer relative flex items-center justify-center overflow-hidden"
          onClick={() => handleZoneTap('right')}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
        >
          <AnimatePresence>
            {doubleTapFeedback?.side === 'right' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.3 }}
                transition={{ duration: 0.22 }}
                className="w-24 h-24 rounded-full bg-white/25 backdrop-blur-md flex flex-col items-center justify-center text-white border border-white/40 shadow-2xl pointer-events-none"
              >
                <RotateCw size={26} className="text-amber-400 mb-0.5" />
                <span className="text-[10px] font-black tracking-wider">10 SECONDS</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Keyboard Shortcut HUD Overlay */}
      <AnimatePresence>
        {hudFeedback && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -10 }}
            transition={{ duration: 0.15 }}
            className="absolute top-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-2xl bg-black/85 backdrop-blur-md border border-white/20 text-white shadow-2xl flex items-center gap-2 pointer-events-none font-bold text-xs"
          >
            <span className="text-amber-400 flex items-center justify-center">{hudFeedback.icon}</span>
            <span>{hudFeedback.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Video / Audio element */}
      <video
        ref={videoElement}
        src={activeStreamUrl || parsed.url}
        poster={poster}
        preload="auto"
        className="w-full h-full object-contain cursor-pointer pointer-events-none"
        autoPlay={autoPlay}
        playsInline
        controls={false}
        controlsList="nodownload noplaybackrate nofullscreen"
        disablePictureInPicture={true}
        disableRemotePlayback={true}
        onError={() => {
          const baseUrl = parsed.url || '';
          const canProxyRetry =
            !usedProxyFallback &&
            (baseUrl.startsWith('http://') || baseUrl.startsWith('https://')) &&
            !baseUrl.includes('/videos/stream');

          if (canProxyRetry) {
            const apiBase = getBaseURL().replace(/\/+$/, '');
            setUsedProxyFallback(true);
            setIsBuffering(true);
            setActiveStreamUrl(`${apiBase}/videos/stream/?url=${encodeURIComponent(baseUrl)}`);
            return;
          }

          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError(
            'This media format or codec could not play directly in your browser (for example, .MOV files using Apple ProRes/HEVC or .AVI). Convert videos to MP4 (H.264) for universal playback, or download the file below.'
          );
        }}
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); return false; }}
        onDragStart={(e) => { e.preventDefault(); return false; }}
        onTimeUpdate={handleTimeUpdateInternal}
        onDurationChange={handleDurationChange}
        onLoadedMetadata={(e) => {
          setPlaybackError(null);
          handleLoadedMetadataInternal(e);
        }}
        onEnded={() => {
          setIsPlaying(false);
          maxWatchedRef.current = duration;
          setMaxWatchedTime(duration);
          if (onEnded) onEnded();
        }}
        onPlay={() => {
          setPlaybackError(null);
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onCanPlay={() => setIsBuffering(false)}
      />

      {/* Audio Lesson Visual Backdrop (for MP3, WAV, M4A, AAC, OGG, FLAC) */}
      {isAudioMedia && !playbackError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 pointer-events-none z-0 px-6 text-center">
          <div className={`w-16 h-16 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary mb-3 shadow-lg ${isPlaying ? 'animate-pulse' : ''}`}>
            <Music size={28} />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-primary/80">Audio Lesson Stream</span>
          {title && <p className="text-sm font-bold text-white mt-1 max-w-md truncate">{title}</p>}
        </div>
      )}

      {/* Unsupported Codec / Playback Error Fallback Overlay */}
      {playbackError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center space-y-3 pointer-events-auto">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <AlertCircle size={24} />
          </div>
          <h4 className="text-sm font-bold text-white">Media Playback Not Supported in This Browser</h4>
          <p className="text-xs text-slate-300 max-w-md leading-relaxed">{playbackError}</p>
          <button
            type="button"
            onClick={() => downloadFileDirectly(parsed.url, title || 'lesson_media')}
            className="px-4 py-2 rounded-xl bg-primary hover:brightness-110 text-primary-foreground text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg"
          >
            <Download size={14} />
            <span>Download / Open File</span>
          </button>
        </div>
      )}

      {/* Skipping Locked Warning Banner */}
      <AnimatePresence>
        {lockWarning && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="absolute top-12 inset-x-0 flex justify-center pointer-events-none z-40 px-4"
          >
            <div className="px-4 py-2 rounded-xl bg-slate-950/90 border border-amber-500/50 text-amber-300 text-xs font-bold shadow-2xl flex items-center gap-2 backdrop-blur-md">
              <Lock size={14} className="text-amber-400 shrink-0" />
              <span>{lockWarning}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Buffering Spinner */}
      <AnimatePresence>
        {isBuffering && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs pointer-events-none z-20"
          >
            <div className="relative flex items-center justify-center p-3">
              <div className="w-16 h-16 rounded-full border-2 border-white/15 border-t-orange-500 animate-spin" />
              <img 
                src={branding?.logo_url || '/hadescore_brand_logo_white.png'} 
                alt="Loading" 
                className="w-8 h-8 object-contain rounded-full absolute animate-pulse drop-shadow-lg"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/logo.png';
                }}
              />


            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Big Play/Pause Button (on hover/pause) */}
      <AnimatePresence>
        {(!isPlaying || showControls) && !isBuffering && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.2 }}
            onClick={togglePlay}
            className="absolute inset-0 flex items-center justify-center cursor-pointer pointer-events-auto z-10"
          >
            <div className="h-16 w-16 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md flex items-center justify-center text-white border border-white/25 shadow-2xl hover:scale-110 transition-all duration-200">
              {isPlaying ? (
                <Pause size={26} className="text-white fill-white" />
              ) : (
                <Play size={26} className="text-white fill-white ml-1" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Gradient Header */}
      <AnimatePresence>
        {showControls && title && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="absolute top-0 inset-x-0 p-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none z-20 flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-white/10 text-white/90 border border-white/15">
                Lesson Stream
              </span>
              <h3 className="text-xs font-bold text-white drop-shadow-md truncate max-w-md">{title}</h3>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Cyber Glassmorphic Controls Bar */}
      <AnimatePresence>
        {(showControls || !isPlaying) && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-0 inset-x-0 p-3.5 bg-gradient-to-t from-black/95 via-black/70 to-transparent z-30 space-y-2 pointer-events-auto"
          >
            {/* Interactive Timeline Progress Bar */}
            <div 
              ref={scrubBarRef}
              onMouseMove={handleScrubMove}
              onMouseDown={() => setIsScrubbing(true)}
              onMouseUp={() => setIsScrubbing(false)}
              onClick={handleScrubClick}
              onMouseLeave={() => setHoverTime(null)}
              className="relative h-1.5 w-full bg-white/20 hover:h-2.5 rounded-full cursor-pointer transition-all duration-150 group/scrub flex items-center"
            >
              {/* Buffer Bar */}
              <div 
                className="absolute left-0 top-0 bottom-0 bg-white/25 rounded-full transition-all"
                style={{ width: `${buffered}%` }}
              />

              {/* Unlocked / Watched Progression Track (subtle cyan marker) */}
              {disableForwardSeeking && (
                <div 
                  className="absolute left-0 top-0 bottom-0 bg-white/10 rounded-full transition-all"
                  style={{ width: `${maxWatchedPercent}%` }}
                />
              )}

              {/* Current Progress Bar */}
              <div 
                className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-orange-500 to-amber-500 rounded-full shadow-sm"
                style={{ width: `${progressPercent}%` }}
              />

              {/* Scrubber Knob */}
              <div 
                className="absolute h-3.5 w-3.5 bg-white rounded-full border border-white/40 shadow-lg -translate-x-1/2 scale-0 group-hover/scrub:scale-100 transition-transform"
                style={{ left: `${progressPercent}%` }}
              />

              {/* Hover Timestamp Tooltip */}
              {hoverTime !== null && (
                <div 
                  className="absolute -top-8 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/20 text-[10px] font-mono font-bold text-white shadow-xl pointer-events-none flex items-center gap-1.5 z-30"
                  style={{ left: `${hoverPos}%` }}
                >
                  {disableForwardSeeking && hoverTime > maxWatchedTime + 1 && (
                    <Lock size={10} className="text-amber-400 shrink-0" />
                  )}
                  <span>{formatTime(hoverTime)}</span>
                  {disableForwardSeeking && hoverTime > maxWatchedTime + 1 && (
                    <span className="text-[8px] uppercase text-amber-400 font-sans font-black tracking-wider">(Locked)</span>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Controls Row */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              {/* Left: Play/Pause, Volume, Time */}
              <div className="flex items-center gap-2 sm:gap-3">
                {/* Play / Pause Toggle */}
                <button
                  onClick={togglePlay}
                  className="p-1.5 rounded-lg text-white hover:text-orange-400 hover:bg-white/10 transition-colors"
                  title={isPlaying ? "Pause (Space)" : "Play (Space)"}
                >
                  {isPlaying ? <Pause size={17} /> : <Play size={17} />}
                </button>

                {/* Rewind -10s */}
                <button
                  onClick={() => seekRelative(-10)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  title="Rewind 10 seconds"
                >
                  <RotateCcw size={15} />
                </button>

                {/* Skip +10s */}
                <button
                  onClick={() => seekRelative(10)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  title="Forward 10 seconds"
                >
                  <RotateCw size={15} />
                </button>

                {/* Volume Slider */}
                <div className="flex items-center gap-1.5 group/volume">
                  <button
                    onClick={toggleMute}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                    title={isMuted ? "Unmute (m)" : "Mute (m)"}
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX size={16} className="text-rose-400" />
                    ) : volume < 0.5 ? (
                      <Volume1 size={16} />
                    ) : (
                      <Volume2 size={16} />
                    )}
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                    className="w-14 sm:w-20 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-orange-500 opacity-80 hover:opacity-100 transition-opacity"
                  />
                </div>

                {/* Time Display */}
                <div className="text-[11px] font-mono font-medium text-slate-300 select-none pl-1">
                  <span className="text-white font-bold">{formatTime(currentTime)}</span>
                  <span className="text-slate-500 mx-1">/</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Right: Speed, PiP, Fullscreen */}
              <div className="flex items-center gap-1 sm:gap-2 relative">
                {/* Speed Dropdown Button */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setShowSpeedMenu(!showSpeedMenu);
                      setShowQualityMenu(false);
                    }}
                    className="px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wide text-slate-300 hover:text-white hover:bg-white/10 transition-colors border border-white/20"
                  >
                    {currentSpeed}×
                  </button>

                  {/* Speed Popup */}
                  <AnimatePresence>
                    {showSpeedMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute bottom-full right-0 mb-2 p-1.5 rounded-xl bg-slate-950/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl min-w-[90px] z-50 flex flex-col gap-0.5"
                      >
                        {SPEED_OPTIONS.map((speed) => (
                          <button
                            key={speed}
                            onClick={() => handleSpeedSelect(speed)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center justify-between transition-colors ${
                              currentSpeed === speed
                                ? 'bg-orange-500/20 text-orange-400 font-extrabold'
                                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                            }`}
                          >
                            <span>{speed}×</span>
                            {currentSpeed === speed && <Check size={12} className="text-orange-400" />}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Quality Dropdown Button */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setShowQualityMenu(!showQualityMenu);
                      setShowSpeedMenu(false);
                    }}
                    className="px-2 py-1 rounded-lg text-[10px] font-bold tracking-wide text-slate-300 hover:text-white hover:bg-white/10 transition-colors border border-white/20 flex items-center gap-1 cursor-pointer"
                    title="Video Quality"
                  >
                    <Settings size={12} className={showQualityMenu ? 'text-orange-400 rotate-45 transition-transform' : 'transition-transform'} />
                    <span>{currentQuality === 'Auto' ? 'Auto' : currentQuality}</span>
                    {(currentQuality === '1080p' || currentQuality === '720p') && (
                      <span className="text-[8px] px-1 py-0.2 rounded bg-orange-500/80 text-white font-black leading-none">HD</span>
                    )}
                  </button>

                  {/* Quality Popup */}
                  <AnimatePresence>
                    {showQualityMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute bottom-full right-0 mb-2 p-1.5 rounded-xl bg-slate-950/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl min-w-[150px] z-50 flex flex-col gap-0.5"
                      >
                        <div className="px-2.5 py-1 text-[9px] uppercase tracking-wider font-bold text-slate-400 border-b border-slate-800/80 mb-0.5">
                          Quality Settings
                        </div>
                        {QUALITY_OPTIONS.map((q) => (
                          <button
                            key={q.value}
                            onClick={() => handleQualitySelect(q.value)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-between transition-colors cursor-pointer ${
                              currentQuality === q.value
                                ? 'bg-orange-500/20 text-orange-400 font-extrabold'
                                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span>{q.label}</span>
                              {q.badge && (
                                <span className="text-[8px] px-1 rounded bg-slate-800 text-slate-400 font-mono">
                                  {q.badge}
                                </span>
                              )}
                            </div>
                            {currentQuality === q.value && <Check size={12} className="text-orange-400" />}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Picture in Picture */}
                <button
                  onClick={togglePiP}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  title="Picture in Picture"
                >
                  <PictureInPicture2 size={16} />
                </button>

                {/* Fullscreen Toggle */}
                <button
                  onClick={toggleFullscreen}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  title={isFullscreen ? "Exit Fullscreen (f)" : "Fullscreen (f)"}
                >
                  {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default UniversalVideoPlayer;

