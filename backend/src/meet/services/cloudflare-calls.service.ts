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
    const payload: any = {};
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
      this.logger.error(`Failed to create Cloudflare Calls session: ${JSON.stringify(data)}`);
      throw new Error(data.errorDescription || data.errorCode || 'Failed to create session on Cloudflare Calls');
    }

    return {
      sessionId: data.sessionId,
      answerSdp: data.sessionDescription?.sdp,
    };
  }

  /**
   * 2. Host publishes local camera/mic tracks to Cloudflare Anycast edge
   */
  async publishHostTracks(
    secureRoomId: string,
    sessionId: string,
    tracks: CloudflareTrackInfo[],
    offerSdp?: string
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

    // Save active host session for students to subscribe
    this.activeRoomHostSessions.set(secureRoomId, {
      sessionId,
      tracks,
      updatedAt: Date.now(),
    });

    this.logger.log(`Room ${secureRoomId}: Host tracks published to Cloudflare Calls (Session: ${sessionId})`);

    return {
      answerSdp: data.sessionDescription?.sdp,
      tracks: data.tracks || [],
    };
  }

  /**
   * 3. Student subscribes to Host tracks from Cloudflare Anycast edge
   */
  async subscribeStudentTracks(
    secureRoomId: string,
    studentSessionId: string,
    offerSdp: string
  ): Promise<{ answerSdp: string; tracks: any[] }> {
    const hostSession = this.activeRoomHostSessions.get(secureRoomId);
    if (!hostSession) {
      throw new Error('No active Host stream available on Cloudflare Calls for this room yet.');
    }

    const url = `${this.baseUrl}/apps/${this.appId}/sessions/${studentSessionId}/tracks/new`;
    const payload = {
      sessionDescription: {
        type: 'offer',
        sdp: offerSdp,
      },
      tracks: hostSession.tracks.map((t) => ({
        location: 'remote',
        sessionId: hostSession.sessionId,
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
      this.logger.error(`Failed to subscribe student to Cloudflare Calls: ${JSON.stringify(data)}`);
      throw new Error(data.errorDescription || data.errorCode || 'Failed to subscribe to Cloudflare Calls');
    }

    return {
      answerSdp: data.sessionDescription?.sdp,
      tracks: data.tracks || [],
    };
  }

  /**
   * Check if a room currently has an active Cloudflare Calls broadcast
   */
  getHostSession(secureRoomId: string): CloudflareHostSession | undefined {
    return this.activeRoomHostSessions.get(secureRoomId);
  }

  /**
   * Cleanup room host session when meeting ends
   */
  clearRoomSession(secureRoomId: string) {
    this.activeRoomHostSessions.delete(secureRoomId);
  }
}

