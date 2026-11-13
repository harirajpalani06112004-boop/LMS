import {
  Injectable,
  OnApplicationBootstrap,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import { MeetService } from './meet.service';

interface PeerMeta {
  peerId: string;
  secureRoomId: string;
  sessionId?: number;
  userId: number;
  userName: string;
  userEmail: string;
  role: string;
  isHost: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  isHandRaised: boolean;
  isAdmitted: boolean;
}

@Injectable()
export class MeetSignalingService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(MeetSignalingService.name);
  private wss: WebSocketServer | null = null;

  // Active admitted room participants: secureRoomId -> Set<WebSocket>
  private rooms = new Map<string, Set<WebSocket>>();
  // Waiting room queue: secureRoomId -> Set<WebSocket>
  private waitingRooms = new Map<string, Set<WebSocket>>();
  // Active/Waiting Peer Metas: WebSocket -> PeerMeta
  private peers = new Map<WebSocket, PeerMeta>();
  // peerId -> WebSocket
  private peerSockets = new Map<string, WebSocket>();
  // Room lock states: secureRoomId -> boolean
  private roomLocks = new Map<string, boolean>();
  // Active In-Meeting Polls: secureRoomId -> Poll
  private activePolls = new Map<string, any>();

  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly meetService: MeetService,
  ) {}

  onApplicationBootstrap() {
    try {
      const httpServer = this.httpAdapterHost.httpAdapter.getHttpServer();
      this.wss = new WebSocketServer({ noServer: true });

      httpServer.on('upgrade', (request: any, socket: any, head: any) => {
        try {
          const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
          if (url.pathname === '/meet-signaling' || url.pathname === '/meet-signaling/') {
            this.wss!.handleUpgrade(request, socket, head, (ws) => {
              this.wss!.emit('connection', ws, request);
            });
          }
        } catch (err: any) {
          socket.destroy();
        }
      });

      this.wss.on('connection', (ws: WebSocket) => {
        this.handleConnection(ws);
      });

      this.logger.log('Hadescore Meet WebSocket Signaling Server attached cleanly via upgrade to /meet-signaling');
    } catch (err: any) {
      this.logger.error(`Failed to initialize WebSocket signaling server: ${err.message}`);
    }
  }

  onModuleDestroy() {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }

  private handleConnection(ws: WebSocket) {
    ws.on('message', async (raw: string | Buffer) => {
      try {
        const rawStr = raw.toString();
        // Security check: Drop oversized frames exceeding 128KB to prevent memory buffer exhaustion
        if (rawStr.length > 131072) {
          this.logger.warn('Signaling message dropped: frame exceeded 128KB memory boundary.');
          return;
        }
        const msg = JSON.parse(rawStr);
        await this.handleMessage(ws, msg);
      } catch (err: any) {
        this.logger.warn(`Invalid signaling message: ${err.message}`);
      }
    });

    ws.on('close', () => {
      this.handleDisconnection(ws);
    });

    ws.on('error', (err) => {
      this.logger.error(`WebSocket error for peer: ${err.message}`);
    });
  }

  private async handleMessage(ws: WebSocket, msg: any) {
    const { type } = msg;

    switch (type) {
      case 'join': {
        const { secureRoomId, sessionId, userId, userName, userEmail, role, isHost, isMuted, isVideoOff } = msg;
        if (!secureRoomId) return;

        const effectiveUserId = Number(userId) || Math.floor(100000 + Math.random() * 900000);
        const peerId = randomUUID();

        // Strict Host Gate: Guests can never be host. Validate if isHost is claimed or user is Staff/Admin.
        let isUserHost = false;
        if (role !== 'GUEST' && (isHost || role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'STAFF' || role === 'MENTOR' || role === 'HOST')) {
          isUserHost = await this.meetService.verifyIsHost(secureRoomId, effectiveUserId);
        }

        let cleanUserName = (userName && typeof userName === 'string') ? userName.trim() : '';

        // If frontend sent no name or generic fallback, resolve actual user full name from DB
        if (!cleanUserName || cleanUserName.toLowerCase() === 'mentor' || cleanUserName.toLowerCase() === 'participant') {
          if (effectiveUserId) {
            try {
              const dbUser = await this.meetService.getUserById(effectiveUserId);
              if (dbUser) {
                cleanUserName = `${dbUser.first_name || ''} ${dbUser.last_name || ''}`.trim() || dbUser.email;
              }
            } catch {}
          }
        }

        // If host still has generic name, retrieve host name from session
        if (isUserHost && (!cleanUserName || cleanUserName.toLowerCase() === 'mentor' || cleanUserName.toLowerCase() === 'participant')) {
          try {
            const sess = await this.meetService.getSessionBySecureRoomId(secureRoomId);
            if (sess) {
              const hostPerson = sess.assigned_mentor || sess.organizer;
              if (hostPerson) {
                cleanUserName = `${hostPerson.first_name || ''} ${hostPerson.last_name || ''}`.trim() || hostPerson.email;
              }
            }
          } catch {}
        }

        if (!cleanUserName) {
          cleanUserName = role === 'GUEST' ? 'Guest' : 'Participant';
        }

        if (!this.rooms.has(secureRoomId)) {
          this.rooms.set(secureRoomId, new Set());
        }
        if (!this.waitingRooms.has(secureRoomId)) {
          this.waitingRooms.set(secureRoomId, new Set());
        }

        const room = this.rooms.get(secureRoomId)!;
        const waitingRoom = this.waitingRooms.get(secureRoomId)!;

        // Clean up only dead/closed sockets first
        for (const existingWs of room) {
          if (existingWs.readyState !== WebSocket.OPEN) {
            room.delete(existingWs);
            this.peers.delete(existingWs);
          }
        }
        for (const waitWs of waitingRoom) {
          if (waitWs.readyState !== WebSocket.OPEN) {
            waitingRoom.delete(waitWs);
            this.peers.delete(waitWs);
          }
        }

        // Duplicate Check: Prevent duplicate users or multi-tab instances of the same participant
        let duplicateInRoom = false;
        for (const existingWs of room) {
          if (existingWs.readyState === WebSocket.OPEN) {
            const p = this.peers.get(existingWs);
            if (p && p.isAdmitted) {
              const sameUser =
                (effectiveUserId && p.userId === effectiveUserId) ||
                (userEmail && p.userEmail && p.userEmail.toLowerCase() === userEmail.toLowerCase());
              if (sameUser) {
                duplicateInRoom = true;
                break;
              }
            }
          }
        }

        if (duplicateInRoom && !isUserHost) {
          this.send(ws, {
            type: 'already-in-meeting',
            message: `You are already connected to this live meeting in another browser tab or device (${cleanUserName}).`,
          });
          try {
            ws.close(4001, 'Already in meeting');
          } catch {}
          return;
        }

        // Room Lock Security Check: Block new join requests if host has locked the room
        const isLocked = Boolean(this.roomLocks.get(secureRoomId));
        if (isLocked && !isUserHost) {
          this.send(ws, {
            type: 'error',
            message: 'This meeting room has been locked by the host for security. New admissions are closed.',
          });
          try {
            ws.close(4003, 'Room is locked');
          } catch {}
          return;
        }

        // Clean up any stale duplicate knock in waiting room for the same user
        for (const waitWs of waitingRoom) {
          if (waitWs.readyState === WebSocket.OPEN && waitWs !== ws) {
            const p = this.peers.get(waitWs);
            if (p) {
              const sameUser =
                (effectiveUserId && p.userId === effectiveUserId) ||
                (userEmail && p.userEmail && p.userEmail.toLowerCase() === userEmail.toLowerCase());
              if (sameUser) {
                try {
                  waitWs.close(4002, 'Replaced by newer session');
                } catch {}
                waitingRoom.delete(waitWs);
                this.peers.delete(waitWs);
              }
            }
          }
        }

        const meta: PeerMeta = {
          peerId,
          secureRoomId,
          sessionId: Number(sessionId) || undefined,
          userId: effectiveUserId,
          userName: cleanUserName,
          userEmail: userEmail || '',
          role: isUserHost ? 'HOST' : (role || 'STUDENT'),
          isHost: isUserHost,
          isMuted: typeof isMuted === 'boolean' ? isMuted : false,
          isVideoOff: typeof isVideoOff === 'boolean' ? isVideoOff : false,
          isScreenSharing: false,
          isHandRaised: false,
          isAdmitted: isUserHost, // Host is immediately admitted
        };

        this.peers.set(ws, meta);
        this.peerSockets.set(peerId, ws);

        if (isUserHost) {
          meta.isAdmitted = true;
          room.add(ws);

          // Get list of existing active peers
          const existingPeers: any[] = [];
          for (const peerWs of room) {
            if (peerWs !== ws && peerWs.readyState === WebSocket.OPEN) {
              const peerData = this.peers.get(peerWs);
              if (peerData && peerData.isAdmitted) {
                existingPeers.push(this.sanitizePeerMeta(peerData));
              }
            }
          }

          const isRoomLocked = Boolean(this.roomLocks.get(secureRoomId));
          const currentPoll = this.activePolls.get(secureRoomId);
          this.send(ws, {
            type: 'joined',
            peerId,
            existingPeers,
            isRoomLocked,
            activePoll: currentPoll && currentPoll.active ? this.sanitizePoll(currentPoll) : null,
          });

          this.broadcastToRoom(secureRoomId, ws, {
            type: 'peer-joined',
            peer: this.sanitizePeerMeta(meta),
          });

          // Broadcast all pending knock requests to this host
          for (const waitWs of waitingRoom) {
            if (waitWs.readyState === WebSocket.OPEN) {
              const waitMeta = this.peers.get(waitWs);
              if (waitMeta && !waitMeta.isAdmitted) {
                this.send(ws, {
                  type: 'admission-request',
                  peer: this.sanitizePeerMeta(waitMeta),
                });
              }
            }
          }

          this.logger.log(`Host joined Hadescore Meet [Room: ${secureRoomId}, User: ${meta.userName} (${peerId}), Role: ${meta.role}]`);
        } else {
          // Participant / Guest knocks and waits for Admin host permission
          meta.isAdmitted = false;
          waitingRoom.add(ws);

          this.send(ws, {
            type: 'waiting-room',
            peerId,
          });

          // Knock to all active hosts in the room
          this.broadcastToHosts(secureRoomId, {
            type: 'admission-request',
            peer: this.sanitizePeerMeta(meta),
          });

          this.logger.log(`Participant knocking in waiting room [Room: ${secureRoomId}, User: ${meta.userName} (${peerId}), Role: ${meta.role}]`);
        }
        break;
      }

      case 'host-admit-peer': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const { targetPeerId } = msg;
        const targetWs = this.peerSockets.get(targetPeerId);
        if (!targetWs || targetWs.readyState !== WebSocket.OPEN) return;

        const targetMeta = this.peers.get(targetWs);
        if (!targetMeta) return;

        const room = this.rooms.get(meta.secureRoomId);
        const waitingRoom = this.waitingRooms.get(meta.secureRoomId);
        if (!room || !waitingRoom) return;

        // Move target from waiting room to active room
        waitingRoom.delete(targetWs);
        room.add(targetWs);
        targetMeta.isAdmitted = true;

        // Gather existing peers for the newly admitted student
        const existingPeers: any[] = [];
        for (const peerWs of room) {
          if (peerWs !== targetWs && peerWs.readyState === WebSocket.OPEN) {
            const peerData = this.peers.get(peerWs);
            if (peerData && peerData.isAdmitted) {
              existingPeers.push(this.sanitizePeerMeta(peerData));
            }
          }
        }

        // Notify admitted student
        const isRoomLocked = Boolean(this.roomLocks.get(meta.secureRoomId));
        const currentPoll = this.activePolls.get(meta.secureRoomId);
        this.send(targetWs, {
          type: 'admitted',
          peerId: targetMeta.peerId,
          existingPeers,
          isRoomLocked,
          activePoll: currentPoll && currentPoll.active ? this.sanitizePoll(currentPoll) : null,
        });

        // Broadcast new peer to active room
        this.broadcastToRoom(meta.secureRoomId, targetWs, {
          type: 'peer-joined',
          peer: this.sanitizePeerMeta(targetMeta),
        });

        // Notify all hosts that admission was resolved
        this.broadcastToHosts(meta.secureRoomId, {
          type: 'admission-resolved',
          peerId: targetPeerId,
          status: 'admitted',
        });

        this.logger.log(`Host admitted peer [Room: ${meta.secureRoomId}, Admitted: ${targetMeta.userName}]`);
        break;
      }

      case 'host-deny-peer': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const { targetPeerId } = msg;
        const targetWs = this.peerSockets.get(targetPeerId);
        if (targetWs) {
          this.send(targetWs, {
            type: 'denied',
            reason: 'The meeting host has declined your admission request.',
          });
          targetWs.close();
        }

        this.broadcastToHosts(meta.secureRoomId, {
          type: 'admission-resolved',
          peerId: targetPeerId,
          status: 'denied',
        });
        break;
      }

      case 'signal': {
        const { targetPeerId, data } = msg;
        const senderMeta = this.peers.get(ws);
        if (!senderMeta || !targetPeerId || !senderMeta.isAdmitted) return;

        const targetWs = this.peerSockets.get(targetPeerId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          this.send(targetWs, {
            type: 'signal',
            senderPeerId: senderMeta.peerId,
            data,
          });
        }
        break;
      }

      case 'media-state': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isAdmitted) return;

        if (typeof msg.isMuted === 'boolean') meta.isMuted = msg.isMuted;
        if (typeof msg.isVideoOff === 'boolean') meta.isVideoOff = msg.isVideoOff;
        if (typeof msg.isScreenSharing === 'boolean') meta.isScreenSharing = msg.isScreenSharing;
        if (typeof msg.isHold === 'boolean') (meta as any).isHold = msg.isHold;

        this.broadcastToRoom(meta.secureRoomId, ws, {
          type: 'peer-media-state',
          peerId: meta.peerId,
          isMuted: meta.isMuted,
          isVideoOff: meta.isVideoOff,
          isScreenSharing: meta.isScreenSharing,
          isHold: (meta as any).isHold || false,
        });
        break;
      }

      case 'raise-hand': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isAdmitted) return;

        meta.isHandRaised = Boolean(msg.isHandRaised);
        this.broadcastToRoom(meta.secureRoomId, null, {
          type: 'peer-hand-raised',
          peerId: meta.peerId,
          isHandRaised: meta.isHandRaised,
        });
        break;
      }

      case 'chat': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isAdmitted || !msg.message?.trim()) return;

        // Anti-XSS Chat Sanitization: Neutralize script tags and injection vectors
        const cleanMessage = msg.message
          .trim()
          .slice(0, 2000)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#x27;');

        const chatPayload = {
          id: randomUUID(),
          senderId: meta.userId,
          senderName: meta.userName,
          isHost: meta.isHost,
          message: cleanMessage,
          timestamp: new Date().toISOString(),
        };

        this.broadcastToRoom(meta.secureRoomId, null, {
          type: 'chat',
          chat: chatPayload,
        });
        break;
      }

      case 'whiteboard-draw': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isAdmitted || !msg.stroke) return;

        this.broadcastToRoom(meta.secureRoomId, ws, {
          type: 'whiteboard-draw',
          stroke: msg.stroke,
        });
        break;
      }

      case 'whiteboard-clear': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isAdmitted) return;

        this.broadcastToRoom(meta.secureRoomId, ws, {
          type: 'whiteboard-clear',
        });
        break;
      }

      case 'host-mute-peer': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const targetWs = this.peerSockets.get(msg.targetPeerId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          this.send(targetWs, { type: 'force-mute' });
        }
        break;
      }

      case 'host-unmute-peer': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const targetWs = this.peerSockets.get(msg.targetPeerId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          this.send(targetWs, { type: 'force-unmute' });
        }
        break;
      }

      case 'host-toggle-peer-mic': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const targetWs = this.peerSockets.get(msg.targetPeerId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          this.send(targetWs, { type: 'toggle-mic' });
        }
        break;
      }

      case 'host-eject-peer': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const targetWs = this.peerSockets.get(msg.targetPeerId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          this.send(targetWs, { type: 'ejected', reason: 'Removed by host' });
          targetWs.close();
        }
        break;
      }

      case 'host-end-meeting': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        await this.meetService.endMeeting(meta.secureRoomId, { id: meta.userId, role: meta.role } as any);

        this.broadcastToRoom(meta.secureRoomId, null, {
          type: 'meeting-ended',
          reason: 'Host ended the meeting for everyone.',
        });

        const room = this.rooms.get(meta.secureRoomId);
        if (room) {
          for (const s of room) s.close();
          this.rooms.delete(meta.secureRoomId);
        }

        const waiting = this.waitingRooms.get(meta.secureRoomId);
        if (waiting) {
          for (const s of waiting) s.close();
          this.waitingRooms.delete(meta.secureRoomId);
        }
        break;
      }

      case 'heartbeat': {
        const meta = this.peers.get(ws);
        if (meta && meta.sessionId && meta.isAdmitted) {
          await this.meetService.recordHeartbeat(meta.sessionId, meta.userId);
        }
        break;
      }

      case 'host-toggle-room-lock': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const isLocked = Boolean(msg.isLocked);
        this.roomLocks.set(meta.secureRoomId, isLocked);

        this.broadcastToRoom(meta.secureRoomId, null, {
          type: 'room-lock-changed',
          isLocked,
        });
        this.logger.log(`Room lock changed for [Room: ${meta.secureRoomId}] -> ${isLocked ? 'LOCKED' : 'UNLOCKED'}`);
        break;
      }

      case 'create-poll': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const { question, options } = msg;
        if (!question || !Array.isArray(options) || options.length < 2) return;

        const pollId = `poll_${Date.now()}`;
        const newPoll = {
          id: pollId,
          question: String(question).trim(),
          options: options.map((opt: string, idx: number) => ({
            id: idx,
            text: String(opt).trim(),
            votes: 0,
          })),
          totalVotes: 0,
          voters: {} as Record<string, number>,
          active: true,
          createdAt: Date.now(),
        };

        this.activePolls.set(meta.secureRoomId, newPoll);

        this.broadcastToRoom(meta.secureRoomId, null, {
          type: 'poll-started',
          poll: this.sanitizePoll(newPoll),
        });
        this.logger.log(`Live Poll launched in [Room: ${meta.secureRoomId}]: "${newPoll.question}"`);
        break;
      }

      case 'vote-poll': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isAdmitted) return;

        const { pollId, optionIndex } = msg;
        const currentPoll = this.activePolls.get(meta.secureRoomId);
        if (!currentPoll || currentPoll.id !== pollId || !currentPoll.active) return;

        // Prevent double voting by same peerId
        if (currentPoll.voters[meta.peerId] !== undefined) return;

        const optIdx = Number(optionIndex);
        if (optIdx >= 0 && optIdx < currentPoll.options.length) {
          currentPoll.options[optIdx].votes += 1;
          currentPoll.totalVotes += 1;
          currentPoll.voters[meta.peerId] = optIdx;

          this.broadcastToRoom(meta.secureRoomId, null, {
            type: 'poll-updated',
            poll: this.sanitizePoll(currentPoll),
          });
        }
        break;
      }

      case 'end-poll': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isHost) return;

        const currentPoll = this.activePolls.get(meta.secureRoomId);
        if (currentPoll) {
          currentPoll.active = false;
          this.broadcastToRoom(meta.secureRoomId, null, {
            type: 'poll-ended',
            poll: this.sanitizePoll(currentPoll),
          });
          this.logger.log(`Live Poll finalized in [Room: ${meta.secureRoomId}]: "${currentPoll.question}"`);
        }
        break;
      }

      case 'send-reaction': {
        const meta = this.peers.get(ws);
        if (!meta || !meta.isAdmitted) return;

        const { reactionType } = msg;
        if (!reactionType) return;

        const reactionId = `react_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        this.broadcastToRoom(meta.secureRoomId, null, {
          type: 'reaction-received',
          reaction: {
            id: reactionId,
            type: String(reactionType),
            senderName: meta.userName,
            senderPeerId: meta.peerId,
            timestamp: Date.now(),
          },
        });
        break;
      }

      default:
        break;
    }
  }

  private handleDisconnection(ws: WebSocket) {
    const meta = this.peers.get(ws);
    if (!meta) return;

    const { secureRoomId, peerId, sessionId, userId, userName } = meta;

    this.peers.delete(ws);
    this.peerSockets.delete(peerId);

    // Remove from waiting room if was waiting
    const waitingRoom = this.waitingRooms.get(secureRoomId);
    if (waitingRoom) {
      waitingRoom.delete(ws);
      if (waitingRoom.size === 0) {
        this.waitingRooms.delete(secureRoomId);
      }
      this.broadcastToHosts(secureRoomId, {
        type: 'admission-resolved',
        peerId,
        status: 'disconnected',
      });
    }

    // Remove from active room
    const room = this.rooms.get(secureRoomId);
    if (room) {
      room.delete(ws);
      if (room.size === 0) {
        this.rooms.delete(secureRoomId);
      } else {
        this.broadcastToRoom(secureRoomId, null, {
          type: 'peer-left',
          peerId,
          userId,
          userName,
        });
      }
    }

    if (sessionId && meta.isAdmitted) {
      this.meetService.leaveMeeting(sessionId, userId).catch(() => {});
    }

    this.logger.log(`Peer disconnected [Room: ${secureRoomId}, Peer: ${userName} (${peerId})]`);
  }

  private broadcastToRoom(secureRoomId: string, excludeWs: WebSocket | null, payload: any) {
    const room = this.rooms.get(secureRoomId);
    if (!room) return;

    const raw = JSON.stringify(payload);
    for (const ws of room) {
      if (ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
      }
    }
  }

  private broadcastToHosts(secureRoomId: string, payload: any) {
    const room = this.rooms.get(secureRoomId);
    if (!room) return;

    const raw = JSON.stringify(payload);
    for (const ws of room) {
      if (ws.readyState === WebSocket.OPEN) {
        const peer = this.peers.get(ws);
        if (peer && peer.isHost) {
          ws.send(raw);
        }
      }
    }
  }

  private send(ws: WebSocket, payload: any) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  private sanitizePeerMeta(p: PeerMeta) {
    return {
      peerId: p.peerId,
      userId: p.userId,
      userName: p.userName,
      userEmail: p.userEmail,
      role: p.role,
      isHost: p.isHost,
      isMuted: p.isMuted,
      isVideoOff: p.isVideoOff,
      isScreenSharing: p.isScreenSharing,
      isHandRaised: p.isHandRaised,
    };
  }

  private sanitizePoll(poll: any) {
    if (!poll) return null;
    return {
      id: poll.id,
      question: poll.question,
      options: poll.options.map((o: any) => ({
        id: o.id,
        text: o.text,
        votes: o.votes,
      })),
      totalVotes: poll.totalVotes,
      active: poll.active,
      createdAt: poll.createdAt,
    };
  }
}
