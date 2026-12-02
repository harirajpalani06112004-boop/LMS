import { useState, useEffect, useRef, useCallback } from 'react';
import toast from 'react-hot-toast';
import api, { getBaseURL } from '../../../services/api';

export interface PeerInfo {
  peerId: string;
  userId: number;
  userName: string;
  userEmail: string;
  role: string;
  isHost: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  isHandRaised: boolean;
  isHold?: boolean;
  stream?: MediaStream;
  isSpeaking?: boolean;
}

export interface WaitingPeer {
  peerId: string;
  userId: number;
  userName: string;
  userEmail: string;
  role: string;
}

export interface ChatMessage {
  id: string;
  senderId: number;
  senderName: string;
  isHost: boolean;
  message: string;
  timestamp: string;
}

export interface WhiteboardStroke {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  size: number;
  isEraser?: boolean;
}

export interface PollOption {
  id: number;
  text: string;
  votes: number;
}

export interface PollData {
  id: string;
  question: string;
  options: PollOption[];
  totalVotes: number;
  active: boolean;
  createdAt?: number;
}

export interface FloatingReaction {
  id: string;
  type: string;
  senderName: string;
  senderPeerId?: string;
  timestamp: number;
}

interface UseWebRTCOptions {
  enabled?: boolean;
  secureRoomId: string;
  sessionId?: number;
  userId: number;
  userName: string;
  userEmail: string;
  role: string;
  isHost: boolean;
  initialStream?: MediaStream | null;
  initialAudioEnabled?: boolean;
  initialVideoEnabled?: boolean;
  selectedAudioInput?: string;
  selectedVideoInput?: string;
  onMeetingEnded?: (reason?: string) => void;
  onEjected?: (reason?: string) => void;
  onDenied?: (reason?: string) => void;
  onWhiteboardDraw?: (stroke: WhiteboardStroke) => void;
  onWhiteboardClear?: () => void;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ],
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
  iceCandidatePoolSize: 10,
};

// Keep browser-generated SDP valid across Chrome, Safari, Android, and iOS;
// bitrate & resolution tuning is applied cleanly via RTCRtpSender.setParameters in boostSenders().
function optimizeSdp(sdp: string): string {
  return sdp || '';
}

function findSenderByKind(pc: RTCPeerConnection, kind: 'audio' | 'video'): RTCRtpSender | undefined {
  const matchedTransceiver = pc.getTransceivers().find(
    (t) => t.sender?.track?.kind === kind || t.receiver?.track?.kind === kind
  );
  if (matchedTransceiver?.sender) return matchedTransceiver.sender;
  return pc.getSenders().find((s) => s.track?.kind === kind);
}

// Boost sender encoding parameters: Locks in 1080p Full HD & prevents downscaling/blurring
function boostSenders(pc: RTCPeerConnection, isScreen: boolean = false) {
  try {
    pc.getSenders().forEach((sender) => {
      if (sender.track?.kind === 'video') {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = isScreen ? 8000000 : 6000000; // 6-8 Mbps Full HD
        params.encodings[0].maxFramerate = 30; // 30 FPS steady
        params.encodings[0].priority = 'high';
        params.encodings[0].networkPriority = 'high';
        // 'maintain-resolution' ensures text, code & screen share NEVER downscale or become blurry
        (params as any).degradationPreference = 'maintain-resolution';
        sender.setParameters(params).catch(() => {});
      } else if (sender.track?.kind === 'audio') {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = 192000; // 192 kbps studio audio
        params.encodings[0].priority = 'high';
        params.encodings[0].networkPriority = 'high';
        sender.setParameters(params).catch(() => {});
      }
    });
  } catch (e) {}
}

export function useWebRTC({
  enabled = true,
  secureRoomId,
  sessionId,
  userId,
  userName,
  userEmail,
  role,
  isHost,
  initialStream,
  initialAudioEnabled = true,
  initialVideoEnabled = true,
  selectedAudioInput,
  selectedVideoInput,
  onMeetingEnded,
  onEjected,
  onDenied,
  onWhiteboardDraw,
  onWhiteboardClear,
}: UseWebRTCOptions) {
  const optionsRef = useRef({
    enabled,
    secureRoomId,
    sessionId,
    userId,
    userName,
    userEmail,
    role,
    isHost,
    initialStream,
    initialAudioEnabled,
    initialVideoEnabled,
    selectedAudioInput,
    selectedVideoInput,
    onMeetingEnded,
    onEjected,
    onDenied,
    onWhiteboardDraw,
    onWhiteboardClear,
  });
  optionsRef.current = {
    enabled,
    secureRoomId,
    sessionId,
    userId,
    userName,
    userEmail,
    role,
    isHost,
    initialStream,
    initialAudioEnabled,
    initialVideoEnabled,
    selectedAudioInput,
    selectedVideoInput,
    onMeetingEnded,
    onEjected,
    onDenied,
    onWhiteboardDraw,
    onWhiteboardClear,
  };

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<Map<string, PeerInfo>>(new Map());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isWaitingRoom, setIsWaitingRoom] = useState(false);
  const [admissionRequests, setAdmissionRequests] = useState<WaitingPeer[]>([]);
  const [myPeerId, setMyPeerId] = useState<string>('');
  const [audioEnabled, setAudioEnabled] = useState(initialAudioEnabled);
  const [videoEnabled, setVideoEnabled] = useState(initialVideoEnabled);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [localSpeaking, setLocalSpeaking] = useState(false);
  const [isRoomLocked, setIsRoomLocked] = useState(false);
  const [activePoll, setActivePoll] = useState<PollData | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  const socketRef = useRef<WebSocket | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, PeerInfo>>(new Map());
  const heartbeatTimerRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioAnalyserRef = useRef<AnalyserNode | null>(null);
  const remoteAnalysersRef = useRef<Map<string, AnalyserNode>>(new Map());
  const animationFrameRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const iceCandidateQueuesRef = useRef<Map<string, any[]>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const audioEnabledRef = useRef<boolean>(initialAudioEnabled);
  const videoEnabledRef = useRef<boolean>(initialVideoEnabled);
  const isScreenSharingRef = useRef<boolean>(false);
  const myPeerIdRef = useRef<string>('');

  peersRef.current = peers;
  audioEnabledRef.current = audioEnabled;
  videoEnabledRef.current = videoEnabled;
  isScreenSharingRef.current = isScreenSharing;
  myPeerIdRef.current = myPeerId;

  // Cloudflare Calls (Serverless SFU for 100+ Live Attendees - Backup & Scale Engine)
  const cfHostPcRef = useRef<RTCPeerConnection | null>(null);
  const cfStudentPcRef = useRef<RTCPeerConnection | null>(null);
  const cfPeerSubsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const p2pFallbackTimersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const [isCloudflareSfuActive, setIsCloudflareSfuActive] = useState<boolean>(false);

  const attachRemoteTrack = useCallback((targetPeerId: string, track: MediaStreamTrack, fromSfu = false) => {
    if (!targetPeerId || !track) return;

    const p2pPc = peerConnectionsRef.current.get(targetPeerId);
    const p2pConnected = p2pPc && (p2pPc.connectionState === 'connected' || p2pPc.iceConnectionState === 'connected' || p2pPc.iceConnectionState === 'completed');

    if (track.kind === 'video') {
      track.contentHint = 'detail';
    } else if (track.kind === 'audio') {
      track.contentHint = 'speech';
    }

    const existingStream = remoteStreamsRef.current.get(targetPeerId);
    // Do not let SFU overwrite a live P2P track of the same kind
    if (fromSfu && p2pConnected && existingStream?.getTracks().some((t) => t.kind === track.kind && t.readyState === 'live')) {
      return;
    }

    const baseTracks = existingStream ? existingStream.getTracks().filter((t) => t.kind !== track.kind && t.id !== track.id) : [];
    const updatedStream = new MediaStream([...baseTracks, track]);
    remoteStreamsRef.current.set(targetPeerId, updatedStream);

    const refreshPeerStream = () => {
      const current = remoteStreamsRef.current.get(targetPeerId);
      if (!current) return;
      const cloned = new MediaStream(current.getTracks());
      remoteStreamsRef.current.set(targetPeerId, cloned);
      setPeers((prev) => {
        const next = new Map(prev);
        const peer = next.get(targetPeerId);
        if (peer) {
          next.set(targetPeerId, { ...peer, stream: cloned });
        }
        return next;
      });
    };

    track.onunmute = refreshPeerStream;
    track.onended = refreshPeerStream;

    setPeers((prev) => {
      const next = new Map(prev);
      const peer = next.get(targetPeerId);
      if (peer) {
        next.set(targetPeerId, { ...peer, stream: updatedStream });
      }
      return next;
    });

    if (track.kind === 'audio') {
      try {
        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContextClass) {
            audioContextRef.current = new AudioContextClass();
          }
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
          if (audioContextRef.current.state === 'suspended') {
            audioContextRef.current.resume().catch(() => {});
          }
          const source = audioContextRef.current.createMediaStreamSource(new MediaStream([track]));
          const analyser = audioContextRef.current.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          remoteAnalysersRef.current.set(targetPeerId, analyser);
        }
      } catch {
        // ignore AudioContext restriction
      }
    }
  }, []);

  const publishToCloudflare = async (stream: MediaStream, peerId?: string) => {
    try {
      if (!optionsRef.current.secureRoomId) return;
      if (cfHostPcRef.current) {
        try { cfHostPcRef.current.close(); } catch {}
        cfHostPcRef.current = null;
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      cfHostPcRef.current = pc;

      const audioTrack = stream.getAudioTracks()[0];
      const videoTrack = stream.getVideoTracks()[0];
      const activeKey = peerId || myPeerIdRef.current || (optionsRef.current.isHost ? 'host' : undefined);
      const trackPrefix = activeKey || 'peer';
      const pendingTrackNames: Array<{ kind: 'audio' | 'video'; trackName: string }> = [];

      if (audioTrack) {
        pc.addTrack(audioTrack, stream);
        pendingTrackNames.push({ kind: 'audio', trackName: `${trackPrefix}-audio` });
      }
      if (videoTrack) {
        pc.addTrack(videoTrack, stream);
        pendingTrackNames.push({ kind: 'video', trackName: `${trackPrefix}-video` });
      }

      if (pendingTrackNames.length === 0) return;

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await new Promise((r) => setTimeout(r, 250));

      const transceivers = pc.getTransceivers();
      const tracksToPublish = pendingTrackNames.map((item) => {
        const matched = transceivers.find((t) => t.sender?.track?.kind === item.kind);
        return {
          mid: matched?.mid || undefined,
          trackName: item.trackName,
        };
      });

      const res = await api.post(`/meet/room/${optionsRef.current.secureRoomId}/cf-publish`, {
        offerSdp: pc.localDescription?.sdp || offer.sdp,
        peerId: optionsRef.current.isHost ? (activeKey || 'host') : activeKey,
        tracks: tracksToPublish,
      });

      if (res.data?.success && res.data?.answerSdp) {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: res.data.answerSdp }));
        setIsCloudflareSfuActive(true);
        console.log(`[CF Calls] Published stream to Cloudflare Anycast SFU (${trackPrefix})`);
      }
    } catch (e) {
      console.warn('[CF Calls] SFU publish notice (operating on primary P2P):', e);
    }
  };

  const subscribeToCloudflare = async (targetPeerId?: string) => {
    try {
      if (!optionsRef.current.secureRoomId) return;
      if (targetPeerId && cfPeerSubsRef.current.has(targetPeerId)) return;

      const statusRes = await api.get(`/meet/room/${optionsRef.current.secureRoomId}/cf-status`);
      if (!statusRes.data?.enabled) return;

      if (targetPeerId) {
        const publishedIds: string[] = statusRes.data?.publishedPeerIds || [];
        if (!publishedIds.includes(targetPeerId)) return;
      } else if (!statusRes.data?.hasActiveHostStream) {
        return;
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      if (targetPeerId) {
        cfPeerSubsRef.current.set(targetPeerId, pc);
      } else {
        if (cfStudentPcRef.current) {
          try { cfStudentPcRef.current.close(); } catch {}
        }
        cfStudentPcRef.current = pc;
      }

      pc.ontrack = (event) => {
        if (!event.track) return;
        let resolvedPeerId = targetPeerId;
        if (!resolvedPeerId) {
          for (const [id, peer] of peersRef.current.entries()) {
            if (peer.isHost) {
              resolvedPeerId = id;
              break;
            }
          }
        }
        if (resolvedPeerId) {
          attachRemoteTrack(resolvedPeerId, event.track, true);
        }
      };

      const subRes = await api.post(`/meet/room/${optionsRef.current.secureRoomId}/cf-subscribe`, {
        targetPeerId,
      });

      if (subRes.data?.success && subRes.data?.offerSdp && subRes.data?.sessionId) {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: subRes.data.offerSdp }));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await new Promise((r) => setTimeout(r, 150));

        await api.put(`/meet/room/${optionsRef.current.secureRoomId}/cf-renegotiate`, {
          sessionId: subRes.data.sessionId,
          answerSdp: pc.localDescription?.sdp || answer.sdp,
        });

        setIsCloudflareSfuActive(true);
        console.log(`[CF Calls] Subscribed to ${targetPeerId || 'host'} stream via Cloudflare Anycast SFU`);
      }
    } catch (e) {
      if (targetPeerId) {
        cfPeerSubsRef.current.delete(targetPeerId);
      }
      console.warn('[CF Calls] SFU subscribe notice (operating on primary P2P):', e);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Initialize Local Media Stream
  // ─────────────────────────────────────────────────────────────────────────────
  const initLocalStream = useCallback(async () => {
    try {
      // 1. If an existing live stream is provided (e.g. from pre-join lobby), adopt it directly
      const candidateStream = optionsRef.current.initialStream;
      if (candidateStream && candidateStream.getTracks().some((t) => t.readyState === 'live')) {
        candidateStream.getAudioTracks().forEach((track) => {
          track.enabled = initialAudioEnabled;
        });
        if (initialVideoEnabled) {
          candidateStream.getVideoTracks().forEach((track) => {
            track.enabled = true;
          });
        } else {
          // If entering meeting with camera turned off, stop and remove video tracks completely
          // so the hardware webcam sensor and indicator LED turn off immediately!
          candidateStream.getVideoTracks().forEach((track) => {
            try { track.stop(); } catch {}
            candidateStream.removeTrack(track);
          });
        }
        localStreamRef.current = candidateStream;
        setLocalStream(candidateStream);
        return candidateStream;
      }

      // 2. High-grade acoustic echo cancellation & noise suppression parameters
      const audioConstraints: any = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      };
      if (selectedAudioInput) {
        audioConstraints.deviceId = { ideal: selectedAudioInput };
      }

      const videoConstraints: any = selectedVideoInput
        ? { deviceId: { ideal: selectedVideoInput }, width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 } }
        : { facingMode: 'user', width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 } };

      if (!navigator?.mediaDevices) {
        throw new Error('navigator.mediaDevices is undefined in insecure context (requires HTTPS or localhost).');
      }

      let stream: MediaStream;
      if (!initialVideoEnabled) {
        // When joining with video OFF, do NOT touch or request the camera hardware
        // This ensures laptop camera indicator LED stays strictly dark/OFF!
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
      } else {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: videoConstraints,
          });
        } catch (err) {
          console.warn('Initial constraints rejected, attempting mobile fallback:', err);
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: { facingMode: 'user' },
            });
          } catch (err2) {
            console.warn('Video failed on mobile, attempting audio only:', err2);
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          }
        }
      }

      stream.getAudioTracks().forEach((track) => {
        track.enabled = initialAudioEnabled;
      });
      stream.getVideoTracks().forEach((track) => {
        track.enabled = initialVideoEnabled;
      });

      localStreamRef.current = stream;
      setLocalStream(stream);

      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const ctx = new AudioContextClass();
          audioContextRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          audioAnalyserRef.current = analyser;
        }
      } catch (err) {
        // audio context initial gesture restriction
      }

      return stream;
    } catch (err) {
      console.warn('Could not acquire audio/video tracks:', err);
      const emptyStream = new MediaStream();
      localStreamRef.current = emptyStream;
      setLocalStream(emptyStream);
      setAudioEnabled(false);
      setVideoEnabled(false);
      return emptyStream;
    }
  }, [initialAudioEnabled, initialVideoEnabled, selectedAudioInput, selectedVideoInput]);

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Active Speaker Detection Loop
  // ─────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const dataArray = new Uint8Array(128);

    const checkAudioLevels = () => {
      if (audioAnalyserRef.current && localStreamRef.current && localStreamRef.current.getAudioTracks().some((t) => t.enabled)) {
        audioAnalyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length;
        setLocalSpeaking(avg > 25);
      } else {
        setLocalSpeaking(false);
      }

      let peersUpdated = false;
      const updatedMap = new Map(peersRef.current);

      remoteAnalysersRef.current.forEach((analyser, peerId) => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length;
        const isSpeaking = avg > 25;

        const peer = updatedMap.get(peerId);
        if (peer && peer.isSpeaking !== isSpeaking) {
          updatedMap.set(peerId, { ...peer, isSpeaking });
          peersUpdated = true;
        }
      });

      if (peersUpdated) {
        setPeers(updatedMap);
      }

      animationFrameRef.current = requestAnimationFrame(checkAudioLevels);
    };

    animationFrameRef.current = requestAnimationFrame(checkAudioLevels);
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Connect Signaling WebSocket with Auto-Reconnect
  // ─────────────────────────────────────────────────────────────────────────────
  const connectSignaling = useCallback(async () => {
    if (!isMountedRef.current) return;
    const current = optionsRef.current;
    if (!current.enabled || !current.secureRoomId) return;

    if (
      socketRef.current &&
      (socketRef.current.readyState === WebSocket.OPEN || socketRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    let stream = localStreamRef.current;
    if (!stream) {
      stream = await initLocalStream();
    }

    const wsHost = window.location.hostname;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const isLocal =
      wsHost === 'localhost' ||
      wsHost === '127.0.0.1' ||
      wsHost.startsWith('192.168.') ||
      wsHost.startsWith('10.') ||
      wsHost.startsWith('172.');

    let wsUrl: string;
    if (process.env.NEXT_PUBLIC_WS_URL) {
      wsUrl = process.env.NEXT_PUBLIC_WS_URL;
    } else if (isLocal) {
      wsUrl = `${protocol}//${wsHost}:8000/meet-signaling`;
    } else {
      // Derive WebSocket origin from configured backend API URL (e.g. Render)
      const apiBase = getBaseURL();
      if (/^https?:\/\//i.test(apiBase)) {
        const wsOrigin = apiBase
          .replace(/\/api\/?$/i, '')
          .replace(/^https:\/\//i, 'wss://')
          .replace(/^http:\/\//i, 'ws://');
        wsUrl = `${wsOrigin}/meet-signaling`;
      } else {
        wsUrl = `${protocol}//${window.location.host}/meet-signaling`;
      }
    }

    const ws = new WebSocket(wsUrl);
    socketRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      reconnectAttemptsRef.current = 0;

      const latest = optionsRef.current;
      // Send join message using live track/ref state so isMuted/isVideoOff are never stale
      ws.send(
        JSON.stringify({
          type: 'join',
          secureRoomId: latest.secureRoomId,
          sessionId: latest.sessionId,
          userId: latest.userId,
          userName: latest.userName,
          userEmail: latest.userEmail,
          role: latest.role,
          isHost: latest.isHost,
          isMuted: !audioEnabledRef.current,
          isVideoOff: !videoEnabledRef.current,
        })
      );

      // Presence heartbeat every 15s
      if (heartbeatTimerRef.current) clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'heartbeat' }));
        }
      }, 15000);
    };

    ws.onclose = () => {
      setIsConnected(false);
      if (heartbeatTimerRef.current) clearInterval(heartbeatTimerRef.current);

      // Automatic Exponential Backoff Reconnection (1s, 2s, 4s, up to 5 attempts)
      if (isMountedRef.current && optionsRef.current.enabled && reconnectAttemptsRef.current < 5) {
        const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 8000);
        reconnectAttemptsRef.current += 1;
        reconnectTimeoutRef.current = setTimeout(() => {
          connectSignaling();
        }, delay);
      }
    };

    ws.onerror = () => {
      // Handled silently by onclose retry mechanism
    };

    ws.onmessage = async (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        handleSignalingMessage(msg, stream!);
      } catch (err) {
        console.error('Error handling signaling message:', err);
      }
    };
  }, [initLocalStream]);

  useEffect(() => {
    if (!enabled || !secureRoomId) return;

    isMountedRef.current = true;
    connectSignaling();

    return () => {
      isMountedRef.current = false;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (heartbeatTimerRef.current) clearInterval(heartbeatTimerRef.current);
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      if (localStreamRef.current) localStreamRef.current.getTracks().forEach((t) => t.stop());
      if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach((t) => t.stop());
      peerConnectionsRef.current.forEach((pc) => pc.close());
      peerConnectionsRef.current.clear();
      if (cfHostPcRef.current) {
        cfHostPcRef.current.close();
        cfHostPcRef.current = null;
      }
      if (cfStudentPcRef.current) {
        cfStudentPcRef.current.close();
        cfStudentPcRef.current = null;
      }
      cfPeerSubsRef.current.forEach((pc) => pc.close());
      cfPeerSubsRef.current.clear();
      p2pFallbackTimersRef.current.forEach((t) => clearTimeout(t));
      p2pFallbackTimersRef.current.clear();
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, [enabled, secureRoomId, connectSignaling]);

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Signaling Message Handler
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSignalingMessage = async (msg: any, stream: MediaStream) => {
    switch (msg.type) {
      case 'waiting-room': {
        // Student is placed in waiting room
        setIsWaitingRoom(true);
        if (msg.peerId) setMyPeerId(msg.peerId);
        break;
      }

      case 'admission-request': {
        // Host receives a student knock
        setAdmissionRequests((prev) => {
          if (prev.some((p) => p.peerId === msg.peer.peerId)) return prev;
          return [...prev, msg.peer];
        });
        break;
      }

      case 'admission-resolved': {
        // Host removes student from waiting list
        setAdmissionRequests((prev) => prev.filter((p) => p.peerId !== msg.peerId));
        break;
      }

      case 'admitted': {
        // Student admitted by host!
        setIsWaitingRoom(false);
        setMyPeerId(msg.peerId);
        myPeerIdRef.current = msg.peerId;
        if (msg.isRoomLocked !== undefined) setIsRoomLocked(msg.isRoomLocked);
        if (msg.activePoll) setActivePoll(msg.activePoll);

        const newMap = new Map<string, PeerInfo>();
        for (const p of msg.existingPeers || []) {
          newMap.set(p.peerId, p);
          createPeerConnection(p.peerId, stream, true);
        }
        setPeers(newMap);
        publishToCloudflare(localStreamRef.current || stream, msg.peerId);
        subscribeToCloudflare();
        break;
      }

      case 'denied': {
        setIsWaitingRoom(false);
        if (onDenied) onDenied(msg.reason);
        break;
      }

      case 'already-in-meeting': {
        setIsWaitingRoom(false);
        reconnectAttemptsRef.current = 999;
        if (onDenied) {
          onDenied(msg.message || 'You are already connected to this meeting in another tab or device.');
        } else {
          alert(msg.message || 'You are already in this meeting on another device.');
        }
        break;
      }

      case 'joined': {
        // Host immediate join
        setIsWaitingRoom(false);
        setMyPeerId(msg.peerId);
        myPeerIdRef.current = msg.peerId;
        if (msg.isRoomLocked !== undefined) setIsRoomLocked(msg.isRoomLocked);
        if (msg.activePoll) setActivePoll(msg.activePoll);

        const newMap = new Map<string, PeerInfo>();
        for (const p of msg.existingPeers || []) {
          newMap.set(p.peerId, p);
          createPeerConnection(p.peerId, stream, true);
        }
        setPeers(newMap);

        publishToCloudflare(localStreamRef.current || stream, msg.peerId);
        if (!optionsRef.current.isHost) {
          subscribeToCloudflare();
        }
        break;
      }

      case 'peer-joined': {
        setPeers((prev) => {
          const next = new Map(prev);
          next.set(msg.peer.peerId, msg.peer);
          return next;
        });
        createPeerConnection(msg.peer.peerId, localStreamRef.current || stream, false);
        if (msg.peer.isHost && !optionsRef.current.isHost) {
          subscribeToCloudflare();
        }
        break;
      }

      case 'signal': {
        const { senderPeerId, data } = msg;
        let pc = peerConnectionsRef.current.get(senderPeerId);
        if (!pc) {
          const currentStream = localStreamRef.current || stream;
          pc = createPeerConnection(senderPeerId, currentStream, false);
        }

        if (data.type === 'offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data));

          // Drain any queued ICE candidates for this peer
          const queued = iceCandidateQueuesRef.current.get(senderPeerId) || [];
          for (const cand of queued) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch (e) {}
          }
          iceCandidateQueuesRef.current.delete(senderPeerId);

          const rawAnswer = await pc.createAnswer();
          const optimizedSdp = optimizeSdp(rawAnswer.sdp || '');
          const answer = new RTCSessionDescription({ type: rawAnswer.type, sdp: optimizedSdp });
          await pc.setLocalDescription(answer);
          sendSignal(senderPeerId, answer);
          boostSenders(pc);
        } else if (data.type === 'answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data));

          // Drain any queued ICE candidates for this peer
          const queued = iceCandidateQueuesRef.current.get(senderPeerId) || [];
          for (const cand of queued) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch (e) {}
          }
          iceCandidateQueuesRef.current.delete(senderPeerId);
        } else if (data.candidate) {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
            } catch (e) {
              console.warn('Error adding ICE candidate:', e);
            }
          } else {
            // Queue ICE candidate until remote description arrives
            const queue = iceCandidateQueuesRef.current.get(senderPeerId) || [];
            queue.push(data.candidate);
            iceCandidateQueuesRef.current.set(senderPeerId, queue);
          }
        }
        break;
      }

      case 'peer-media-state': {
        setPeers((prev) => {
          const next = new Map(prev);
          const peer = next.get(msg.peerId);
          if (peer) {
            next.set(msg.peerId, {
              ...peer,
              isMuted: msg.isMuted ?? peer.isMuted,
              isVideoOff: msg.isVideoOff ?? peer.isVideoOff,
              isScreenSharing: msg.isScreenSharing ?? peer.isScreenSharing,
              isHold: msg.isHold ?? peer.isHold ?? false,
            });
          }
          return next;
        });
        break;
      }

      case 'peer-hand-raised': {
        setPeers((prev) => {
          const next = new Map(prev);
          const peer = next.get(msg.peerId);
          if (peer) {
            next.set(msg.peerId, { ...peer, isHandRaised: msg.isHandRaised });
          }
          return next;
        });
        break;
      }

      case 'peer-left': {
        const pc = peerConnectionsRef.current.get(msg.peerId);
        if (pc) {
          pc.close();
          peerConnectionsRef.current.delete(msg.peerId);
        }
        const cfSub = cfPeerSubsRef.current.get(msg.peerId);
        if (cfSub) {
          cfSub.close();
          cfPeerSubsRef.current.delete(msg.peerId);
        }
        const fallbackTimer = p2pFallbackTimersRef.current.get(msg.peerId);
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          p2pFallbackTimersRef.current.delete(msg.peerId);
        }
        remoteAnalysersRef.current.delete(msg.peerId);
        remoteStreamsRef.current.delete(msg.peerId);
        setPeers((prev) => {
          const next = new Map(prev);
          next.delete(msg.peerId);
          return next;
        });
        break;
      }

      case 'chat': {
        setChatMessages((prev) => [...prev, msg.chat]);
        break;
      }

      case 'whiteboard-draw': {
        if (optionsRef.current.onWhiteboardDraw && msg.stroke) {
          optionsRef.current.onWhiteboardDraw(msg.stroke);
        }
        break;
      }

      case 'whiteboard-clear': {
        if (optionsRef.current.onWhiteboardClear) {
          optionsRef.current.onWhiteboardClear();
        }
        break;
      }

      case 'force-mute': {
        if (localStreamRef.current) {
          localStreamRef.current.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
        }
        audioEnabledRef.current = false;
        setAudioEnabled(false);
        broadcastMediaState(true, !videoEnabledRef.current, isScreenSharingRef.current);
        break;
      }

      case 'force-unmute': {
        if (localStreamRef.current) {
          localStreamRef.current.getAudioTracks().forEach((t) => {
            t.enabled = true;
          });
        }
        audioEnabledRef.current = true;
        setAudioEnabled(true);
        broadcastMediaState(false, !videoEnabledRef.current, isScreenSharingRef.current);
        break;
      }

      case 'toggle-mic': {
        const nextState = !audioEnabledRef.current;
        if (localStreamRef.current) {
          localStreamRef.current.getAudioTracks().forEach((t) => {
            t.enabled = nextState;
          });
        }
        audioEnabledRef.current = nextState;
        setAudioEnabled(nextState);
        broadcastMediaState(!nextState, !videoEnabledRef.current, isScreenSharingRef.current);
        break;
      }

      case 'ejected': {
        if (onEjected) onEjected(msg.reason);
        break;
      }

      case 'meeting-ended': {
        if (onMeetingEnded) onMeetingEnded(msg.reason);
        break;
      }

      case 'room-lock-changed': {
        setIsRoomLocked(Boolean(msg.isLocked));
        break;
      }

      case 'poll-started':
      case 'poll-updated': {
        if (msg.poll) {
          setActivePoll(msg.poll);
        }
        break;
      }

      case 'poll-ended': {
        if (msg.poll) {
          setActivePoll({ ...msg.poll, active: false });
        } else {
          setActivePoll((prev) => (prev ? { ...prev, active: false } : null));
        }
        break;
      }

      case 'reaction-received': {
        if (msg.reaction) {
          setReactions((prev) => [...prev.slice(-15), msg.reaction]);
          setTimeout(() => {
            setReactions((prev) => prev.filter((r) => r.id !== msg.reaction.id));
          }, 2400);
        }
        break;
      }

      default:
        break;
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Create RTCPeerConnection with Auto-ICE Restart & Transceiver Management
  // ─────────────────────────────────────────────────────────────────────────────
  const createPeerConnection = (targetPeerId: string, stream: MediaStream, isInitiator: boolean) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionsRef.current.set(targetPeerId, pc);

    const activeStream = stream || localStreamRef.current;
    
    // Always configure exactly one audio transceiver and one video transceiver in fixed order (audio first, video second)
    const audioTrack = activeStream?.getAudioTracks()[0] || null;
    const videoTrack = activeStream?.getVideoTracks()[0] || null;

    if (audioTrack && activeStream) {
      try {
        pc.addTrack(audioTrack, activeStream);
      } catch (e) {
        pc.addTransceiver('audio', { direction: 'sendrecv' });
      }
    } else {
      pc.addTransceiver('audio', { direction: 'sendrecv' });
    }

    if (videoTrack && activeStream) {
      try {
        pc.addTrack(videoTrack, activeStream);
      } catch (e) {
        pc.addTransceiver('video', { direction: 'sendrecv' });
      }
    } else {
      pc.addTransceiver('video', { direction: 'sendrecv' });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal(targetPeerId, { candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate });
      }
    };

    const existingFallback = p2pFallbackTimersRef.current.get(targetPeerId);
    if (existingFallback) clearTimeout(existingFallback);
    const fallbackTimer = setTimeout(() => {
      if (!isMountedRef.current) return;
      const state = pc.iceConnectionState;
      const hasLiveTracks = remoteStreamsRef.current
        .get(targetPeerId)
        ?.getTracks()
        .some((t) => t.readyState === 'live');
      if (state !== 'connected' && state !== 'completed' && !hasLiveTracks) {
        subscribeToCloudflare(targetPeerId);
      }
    }, 3500);
    p2pFallbackTimersRef.current.set(targetPeerId, fallbackTimer);

    // Auto ICE Restart + Cloudflare Calls SFU fallback on strict NATs
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        const t = p2pFallbackTimersRef.current.get(targetPeerId);
        if (t) {
          clearTimeout(t);
          p2pFallbackTimersRef.current.delete(targetPeerId);
        }
      } else if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
        if (pc.iceConnectionState === 'failed') {
          subscribeToCloudflare(targetPeerId);
        }
        try {
          pc.restartIce();
          if (isInitiator) {
            pc.createOffer({ iceRestart: true }).then((offer) => {
              pc.setLocalDescription(offer);
              sendSignal(targetPeerId, offer);
            }).catch(() => {});
          }
        } catch {}
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        boostSenders(pc, isScreenSharingRef.current);
      } else if (pc.connectionState === 'failed') {
        subscribeToCloudflare(targetPeerId);
      }
    };

    pc.ontrack = (event) => {
      // 1. Ultra-Low Latency Configuration on Receiver
      if (event.receiver) {
        try {
          if ('playoutDelayHint' in event.receiver) {
            (event.receiver as any).playoutDelayHint = 0; // Immediate real-time playback
          }
          if ('jitterBufferTarget' in event.receiver) {
            (event.receiver as any).jitterBufferTarget = 0.02; // 20ms minimal jitter target
          }
        } catch {}
      }

      if (event.track) {
        attachRemoteTrack(targetPeerId, event.track, false);
      }
    };

    if (isInitiator) {
      // Explicit initial offer to establish call
      (async () => {
        try {
          const rawOffer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true,
          });
          const optimizedSdp = optimizeSdp(rawOffer.sdp || '');
          const offer = new RTCSessionDescription({ type: rawOffer.type, sdp: optimizedSdp });
          await pc.setLocalDescription(offer);
          sendSignal(targetPeerId, offer);
          boostSenders(pc);
        } catch (err) {
          console.error(`Error creating initial offer for ${targetPeerId}:`, err);
        }
      })();
    }

    return pc;
  };

  const sendSignal = (targetPeerId: string, data: any) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'signal',
          targetPeerId,
          data,
        })
      );
    }
  };

  const broadcastMediaState = (isMuted: boolean, isVideoOff: boolean, isScreenSharingVal: boolean, isHoldVal?: boolean) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'media-state',
          isMuted,
          isVideoOff,
          isScreenSharing: isScreenSharingVal,
          isHold: isHoldVal ?? false,
        })
      );
    }
  };

  const broadcastHoldState = (isHold: boolean) => {
    broadcastMediaState(!audioEnabledRef.current, !videoEnabledRef.current, isScreenSharingRef.current, isHold);
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. Public Actions (Audio / Video / Screen Share)
  // ─────────────────────────────────────────────────────────────────────────────
  const toggleAudio = async () => {
    const nextState = !audioEnabledRef.current;
    let track = localStreamRef.current?.getAudioTracks()[0];

    if (nextState) {
      if (!track || track.readyState === 'ended') {
        if (navigator?.mediaDevices?.getUserMedia) {
          try {
            let audioStream: MediaStream;
            try {
              audioStream = await navigator.mediaDevices.getUserMedia({
                audio: selectedAudioInput
                  ? { deviceId: { ideal: selectedAudioInput }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
                  : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
              });
            } catch {
              audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            }
            track = audioStream.getAudioTracks()[0];
            if (track) {
              if (localStreamRef.current) {
                localStreamRef.current.addTrack(track);
                setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
              } else {
                localStreamRef.current = audioStream;
                setLocalStream(audioStream);
              }
              peerConnectionsRef.current.forEach((pc) => {
                const sender = findSenderByKind(pc, 'audio');
                if (sender) {
                  sender.replaceTrack(track || null).catch(() => {});
                }
              });
              if (cfHostPcRef.current) {
                const cfSender = findSenderByKind(cfHostPcRef.current, 'audio');
                if (cfSender) {
                  cfSender.replaceTrack(track || null).catch(() => {});
                } else if (localStreamRef.current) {
                  publishToCloudflare(localStreamRef.current, myPeerIdRef.current);
                }
              }
            }
          } catch (e) {
            console.warn('Could not acquire audio track on toggle:', e);
          }
        }
      } else {
        track.enabled = true;
      }
    } else {
      if (track) {
        track.enabled = false;
      }
    }

    audioEnabledRef.current = nextState;
    setAudioEnabled(nextState);
    broadcastMediaState(!nextState, !videoEnabledRef.current, isScreenSharingRef.current);
  };

  const toggleVideo = async () => {
    const nextState = !videoEnabledRef.current;

    if (nextState) {
      // ── Turn Video ON: Re-acquire camera hardware & stream at pristine 1080p Full HD ──
      if (navigator?.mediaDevices?.getUserMedia) {
        try {
          let videoStream: MediaStream;
          try {
            videoStream = await navigator.mediaDevices.getUserMedia({
              video: selectedVideoInput
                ? { deviceId: { ideal: selectedVideoInput }, width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 } }
                : { facingMode: 'user', width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 30, min: 24 } },
            });
          } catch {
            videoStream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: 'user', width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 } },
            });
          }
          const track = videoStream.getVideoTracks()[0];
          if (track) {
            track.contentHint = 'motion';
            if (localStreamRef.current) {
              // Remove and cleanly stop any lingering tracks first
              localStreamRef.current.getVideoTracks().forEach((vt) => {
                try { vt.stop(); } catch {}
                localStreamRef.current?.removeTrack(vt);
              });
              localStreamRef.current.addTrack(track);
            } else {
              localStreamRef.current = videoStream;
            }
            setLocalStream(new MediaStream(localStreamRef.current.getTracks()));

            // Replace track in peer connections so all participants see live camera in crystal clarity
            peerConnectionsRef.current.forEach((pc) => {
              const sender = findSenderByKind(pc, 'video');
              if (sender) {
                sender.replaceTrack(track).then(() => {
                  boostSenders(pc, false);
                }).catch(() => {});
              }
            });

            if (cfHostPcRef.current) {
              const cfSender = findSenderByKind(cfHostPcRef.current, 'video');
              if (cfSender) {
                cfSender.replaceTrack(track).catch(() => {});
              } else if (localStreamRef.current) {
                publishToCloudflare(localStreamRef.current, myPeerIdRef.current);
              }
            }
          }
        } catch (e) {
          console.warn('Could not acquire video track on toggle:', e);
          toast.error('Could not access camera');
          return;
        }
      }
    } else {
      // ── Turn Video OFF: Completely STOP all video tracks so webcam LED turns OFF immediately! ──
      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((vt) => {
          try {
            vt.stop();
          } catch {}
          localStreamRef.current?.removeTrack(vt);
        });
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      }

      // Tell WebRTC senders to transmit null (avoids sending frozen frames and frees bandwidth)
      peerConnectionsRef.current.forEach((pc) => {
        const sender = findSenderByKind(pc, 'video');
        if (sender) {
          sender.replaceTrack(null).catch(() => {});
        }
      });
      if (cfHostPcRef.current) {
        const cfSender = findSenderByKind(cfHostPcRef.current, 'video');
        if (cfSender) {
          cfSender.replaceTrack(null).catch(() => {});
        }
      }
    }

    videoEnabledRef.current = nextState;
    setVideoEnabled(nextState);
    broadcastMediaState(!audioEnabledRef.current, !nextState, isScreenSharingRef.current);
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharingRef.current) {
      try {
        if (!navigator?.mediaDevices?.getDisplayMedia) {
          alert('Screen sharing requires a secure connection (HTTPS or localhost).');
          return;
        }
        // Pristine 1080p/4K detail preservation screen share
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            displaySurface: 'monitor',
            width: { ideal: 1920, max: 3840 },
            height: { ideal: 1080, max: 2160 },
            frameRate: { ideal: 30, max: 60 },
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
        screenStreamRef.current = stream;
        setScreenStream(stream);
        isScreenSharingRef.current = true;
        setIsScreenSharing(true);

        const screenVideoTrack = stream.getVideoTracks()[0];
        if (screenVideoTrack) {
          // 'detail' contentHint tells WebRTC and OS compositor NEVER to blur text or code
          screenVideoTrack.contentHint = 'detail';
        }

        peerConnectionsRef.current.forEach((pc) => {
          const sender = findSenderByKind(pc, 'video');
          if (sender) {
            sender.replaceTrack(screenVideoTrack).then(() => {
              boostSenders(pc, true);
            }).catch(() => {});
          }
        });

        screenVideoTrack.onended = () => {
          stopScreenSharing();
        };

        broadcastMediaState(!audioEnabledRef.current, !videoEnabledRef.current, true);
      } catch (err) {
        console.warn('Screen share cancelled or rejected:', err);
      }
    } else {
      stopScreenSharing();
    }
  };

  const stopScreenSharing = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setScreenStream(null);
    isScreenSharingRef.current = false;
    setIsScreenSharing(false);

    const cameraVideoTrack = videoEnabledRef.current ? (localStreamRef.current?.getVideoTracks()[0] || null) : null;
    if (cameraVideoTrack) {
      cameraVideoTrack.contentHint = 'motion';
    }
    peerConnectionsRef.current.forEach((pc) => {
      const sender = findSenderByKind(pc, 'video');
      if (sender) {
        sender.replaceTrack(cameraVideoTrack).then(() => {
          boostSenders(pc, false);
        }).catch(() => {});
      }
    });

    broadcastMediaState(!audioEnabledRef.current, !videoEnabledRef.current, false);
  };

  const toggleHandRaise = () => {
    const nextState = !isHandRaised;
    setIsHandRaised(nextState);
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'raise-hand',
          isHandRaised: nextState,
        })
      );
    }
  };

  const sendChatMessage = (message: string) => {
    if (!message.trim() || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'chat',
        message: message.trim(),
      })
    );
  };

  // Host Admission Controls
  const hostAdmitPeer = (targetPeerId: string) => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'host-admit-peer',
        targetPeerId,
      })
    );
  };

  const hostDenyPeer = (targetPeerId: string) => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'host-deny-peer',
        targetPeerId,
      })
    );
  };

  // Host Management Controls
  const hostMutePeer = (targetPeerId: string) => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'host-mute-peer',
        targetPeerId,
      })
    );
  };

  const hostTogglePeerMic = (targetPeerId: string) => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'host-toggle-peer-mic',
        targetPeerId,
      })
    );
  };

  const hostEjectPeer = (targetPeerId: string) => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'host-eject-peer',
        targetPeerId,
      })
    );
  };

  const hostEndMeeting = () => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'host-end-meeting',
      })
    );
  };

  // Adaptive Quality Control (Full HD 1080p / Balanced 720p / Data Saver 480p)
  const [qualityMode, setQualityModeState] = useState<'hd' | 'balanced' | 'saver'>('hd');

  const setQualityMode = async (mode: 'hd' | 'balanced' | 'saver') => {
    setQualityModeState(mode);
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];

    let maxBitrate = 6000000; // 6 Mbps Full HD
    let maxFramerate = 30;
    let scaleDown = 1;

    if (mode === 'balanced') {
      maxBitrate = 2500000;
      maxFramerate = 30;
      scaleDown = 1.25;
    } else if (mode === 'saver') {
      maxBitrate = 800000;
      maxFramerate = 24;
      scaleDown = 1.5;
    }

    if (videoTrack) {
      try {
        await videoTrack.applyConstraints({
          frameRate: { ideal: maxFramerate, max: maxFramerate },
          width: { ideal: Math.round(1920 / scaleDown) },
          height: { ideal: Math.round(1080 / scaleDown) },
        });
      } catch (e) {}
    }

    peerConnectionsRef.current.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        const params = sender.getParameters();
        if (params.encodings && params.encodings[0]) {
          params.encodings[0].maxBitrate = maxBitrate;
          params.encodings[0].maxFramerate = maxFramerate;
          params.encodings[0].scaleResolutionDownBy = scaleDown;
          sender.setParameters(params).catch(() => {});
        }
      }
    });
  };

  // Real-time Collaborative Whiteboard Sync
  const sendWhiteboardDraw = (stroke: WhiteboardStroke) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'whiteboard-draw', stroke }));
    }
  };

  const sendWhiteboardClear = () => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'whiteboard-clear' }));
    }
  };

  const switchAudioDevice = async (deviceId: string) => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const constraints: MediaStreamConstraints = {
        audio: {
          deviceId: { exact: deviceId },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      const newAudioTrack = stream.getAudioTracks()[0];
      if (!newAudioTrack) return;

      const currentStream = localStreamRef.current;
      if (currentStream) {
        const oldAudioTrack = currentStream.getAudioTracks()[0];
        if (oldAudioTrack) {
          currentStream.removeTrack(oldAudioTrack);
          oldAudioTrack.stop();
        }
        currentStream.addTrack(newAudioTrack);
        newAudioTrack.enabled = audioEnabled;
      }

      // Replace audio track across all active WebRTC peer connections
      peerConnectionsRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
        if (sender) {
          sender.replaceTrack(newAudioTrack).catch((err) => {
            console.warn('replaceTrack audio error:', err);
          });
        }
      });

      return newAudioTrack;
    } catch (err) {
      console.warn('switchAudioDevice error:', err);
      throw err;
    }
  };

  const toggleRoomLock = (lock: boolean) => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'host-toggle-room-lock',
        isLocked: lock,
      })
    );
  };

  const createPoll = (question: string, options: string[]) => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'create-poll',
        question,
        options,
      })
    );
  };

  const votePoll = (pollId: string, optionIndex: number) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'vote-poll',
        pollId,
        optionIndex,
      })
    );
  };

  const endPoll = (pollId: string) => {
    if (!isHost || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'end-poll',
        pollId,
      })
    );
  };

  const sendReaction = (reactionType: string) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: 'send-reaction',
        reactionType,
      })
    );
  };

  return {
    localStream,
    screenStream,
    peers: Array.from(peers.values()),
    chatMessages,
    isConnected,
    isWaitingRoom,
    admissionRequests,
    myPeerId,
    audioEnabled,
    videoEnabled,
    isScreenSharing,
    isHandRaised,
    localSpeaking,
    isRoomLocked,
    activePoll,
    reactions,
    qualityMode,
    setQualityMode,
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
    toggleRoomLock,
    createPoll,
    votePoll,
    endPoll,
    sendReaction,
    isCloudflareSfuActive,
    hostEjectPeer,
    hostEndMeeting,
  };
}
