import { Injectable, Logger } from '@nestjs/common';

export interface CloudflareTrackInfo {
  mid?: string;
  trackName: string;
}

export interface CloudflareHostSession {
  sessionId: string;
  tracks: CloudflareTrackInfo[];
  updatedAt: number;
}

@Injectable()
export class CloudflareCallsService {
  private readonly logger = new Logger(CloudflareCallsService.name);

  private readonly appId = process.env.CF_CALLS_APP_ID || '';
  private readonly appSecret = process.env.CF_CALLS_APP_SECRET || '';
  private readonly baseUrl = 'https://rtc.live.cloudflare.com/v1';

  // RoomId -> Active Host Session info for remote subscriptions
  private activeRoomHostSessions = new Map<string, CloudflareHostSession>();
  // RoomId -> (peerId -> CloudflareHostSession) for bidirectional SFU fallback on strict NATs
  private activeRoomPeerSessions = new Map<string, Map<string, CloudflareHostSession>>();

  isConfigured(): boolean {
    return Boolean(this.appId && this.appSecret);
  }

  getAppId(): string {
    return this.appId;
  }

  /**
   * 1. Create a WebRTC session on Cloudflare Anycast SFU
   */
  async createSession(offerSdp?: string): Promise<{ sessionId: string; answerSdp?: string }> {
    if (!this.isConfigured()) {
      throw new Error('Cloudflare Calls is not configured. CF_CALLS_APP_ID or CF_CALLS_APP_SECRET missing.');
    }

    const url = `${this.baseUrl}/apps/${this.appId}/sessions/new`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.appSecret}`,
    };
    const fetchOpts: RequestInit = { method: 'POST', headers };

    if (offerSdp) {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify({
        sessionDescription: {
          type: 'offer',
          sdp: offerSdp,
        },
      });
    }

    const res = await fetch(url, fetchOpts);

    const data = await res.json();
    if (!res.ok) {
      this.logger.error(`Failed to create Cloudflare Calls session: ${JSON.stringify(data)}`);
      throw new Error(data.errorDescription || data.errorCode || 'Failed to create session on Cloudflare Calls');
    }

    return {
      sessionId: data.sessionId,
      answerSdp: data.sessionDescription?.sdp,
    };
  }

  /**
   * 2. Publish local camera/mic tracks to Cloudflare Anycast edge (Host or Participant)
   */
  async publishHostTracks(
    secureRoomId: string,
    sessionId: string,
    tracks: CloudflareTrackInfo[],
    offerSdp?: string,
    peerId?: string,
  ): Promise<{ answerSdp?: string; tracks: any[] }> {
    const url = `${this.baseUrl}/apps/${this.appId}/sessions/${sessionId}/tracks/new`;
    const payload: any = {
      tracks: tracks.map((t) => ({
        location: 'local',
        mid: t.mid,
        trackName: t.trackName,
      })),
    };

    if (offerSdp) {
      payload.sessionDescription = {
        type: 'offer',
        sdp: offerSdp,
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.appSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      this.logger.error(`Failed to publish tracks to Cloudflare Calls: ${JSON.stringify(data)}`);
      throw new Error(data.errorDescription || data.errorCode || 'Failed to publish tracks to Cloudflare Calls');
    }

    const sessionRecord: CloudflareHostSession = {
      sessionId,
      tracks,
      updatedAt: Date.now(),
    };

    if (!peerId || peerId === 'host') {
      this.activeRoomHostSessions.set(secureRoomId, sessionRecord);
    }
    if (peerId) {
      if (!this.activeRoomPeerSessions.has(secureRoomId)) {
        this.activeRoomPeerSessions.set(secureRoomId, new Map());
      }
      this.activeRoomPeerSessions.get(secureRoomId)!.set(peerId, sessionRecord);
    }

    this.logger.log(`Room ${secureRoomId}: Tracks published to Cloudflare Calls (Peer: ${peerId || 'host'}, Session: ${sessionId})`);

    return {
      answerSdp: data.sessionDescription?.sdp,
      tracks: data.tracks || [],
    };
  }

  /**
   * 3. Subscribe to Host or Peer tracks from Cloudflare Anycast edge
   *    Returns an SFU-generated SDP offer that the client answers via /renegotiate.
   */
  async subscribeStudentTracks(
    secureRoomId: string,
    studentSessionId: string,
    targetPeerId?: string,
  ): Promise<{ offerSdp: string; requiresImmediateRenegotiation: boolean; tracks: any[] }> {
    const peerMap = this.activeRoomPeerSessions.get(secureRoomId);
    const targetSession =
      (targetPeerId && peerMap?.get(targetPeerId)) ||
      (!targetPeerId || targetPeerId === 'host' ? this.activeRoomHostSessions.get(secureRoomId) : undefined);

    if (!targetSession) {
      throw new Error(`No active Cloudflare Calls stream available for ${targetPeerId || 'host'} in this room yet.`);
    }

    const url = `${this.baseUrl}/apps/${this.appId}/sessions/${studentSessionId}/tracks/new`;
    const payload = {
      tracks: targetSession.tracks.map((t) => ({
        location: 'remote',
        sessionId: targetSession.sessionId,
        trackName: t.trackName,
      })),
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.appSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      this.logger.error(`Failed to subscribe to Cloudflare Calls: ${JSON.stringify(data)}`);
      throw new Error(data.errorDescription || data.errorCode || 'Failed to subscribe to Cloudflare Calls');
    }

    return {
      offerSdp: data.sessionDescription?.sdp,
      requiresImmediateRenegotiation: Boolean(data.requiresImmediateRenegotiation),
      tracks: data.tracks || [],
    };
  }

  /**
   * 4. Complete SFU subscription handshake by sending client's SDP answer
   */
  async renegotiateSession(sessionId: string, answerSdp: string): Promise<boolean> {
    if (!this.isConfigured()) {
      throw new Error('Cloudflare Calls is not configured.');
    }

    const url = `${this.baseUrl}/apps/${this.appId}/sessions/${sessionId}/renegotiate`;
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${this.appSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionDescription: {
          type: 'answer',
          sdp: answerSdp,
        },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      this.logger.error(`Failed to renegotiate Cloudflare Calls session: ${JSON.stringify(data)}`);
      throw new Error(data.errorDescription || data.errorCode || 'Failed to renegotiate Cloudflare Calls session');
    }
    return true;
  }

  /**
   * Check if a room currently has an active Cloudflare Calls broadcast
   */
  getHostSession(secureRoomId: string): CloudflareHostSession | undefined {
    return this.activeRoomHostSessions.get(secureRoomId);
  }

  getPublishedPeerIds(secureRoomId: string): string[] {
    const peerMap = this.activeRoomPeerSessions.get(secureRoomId);
    return peerMap ? Array.from(peerMap.keys()) : [];
  }

  /**
   * Cleanup room host session when meeting ends
   */
  clearRoomSession(secureRoomId: string) {
    this.activeRoomHostSessions.delete(secureRoomId);
    this.activeRoomPeerSessions.delete(secureRoomId);
  }
}

