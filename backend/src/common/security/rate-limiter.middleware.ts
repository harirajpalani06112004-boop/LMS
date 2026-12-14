import { Injectable, NestMiddleware, HttpStatus } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

/**
 * In-Memory Sliding-Window Adaptive Rate Limiter & Brute-Force Shield
 * Defends Hadescore LMS against credential brute-forcing, password guessing,
 * API denial-of-service floods, and automated scraper bots.
 */
@Injectable()
export class RateLimiterMiddleware implements NestMiddleware {
  private authHits = new Map<string, RateLimitRecord>();
  private uploadHits = new Map<string, RateLimitRecord>();
  private globalHits = new Map<string, RateLimitRecord>();

  constructor() {
    // Periodic memory cleanup every 5 minutes to prevent memory leaks from inactive IPs
    setInterval(() => {
      const now = Date.now();
      this.cleanupMap(this.authHits, now);
      this.cleanupMap(this.uploadHits, now);
      this.cleanupMap(this.globalHits, now);
    }, 5 * 60 * 1000);
  }

  private cleanupMap(map: Map<string, RateLimitRecord>, now: number) {
    for (const [ip, record] of map.entries()) {
      if (now > record.resetTime) {
        map.delete(ip);
      }
    }
  }

  private getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return req.headers['x-real-ip']?.toString() || req.ip || req.socket.remoteAddress || 'unknown';
  }

  use(req: Request, res: Response, next: NextFunction) {
    const ip = this.getClientIp(req);
    const path = req.path.toLowerCase();
    const now = Date.now();

    const isLoopback =
      ip === '127.0.0.1' ||
      ip === '::1' ||
      ip === '::ffff:127.0.0.1' ||
      ip === 'localhost' ||
      ip === 'unknown';

    // Skip general API rate limits for local development / testing to prevent false 429 blocks
    if (isLoopback && !path.includes('/auth/login')) {
      return next();
    }

    // 1. Critical Tier: Authentication & Password Endpoints (Max 25 requests per minute)
    const isAuthRoute =
      path.includes('/auth/login') ||
      path.includes('/token') ||
      path.includes('/auth/forgot-password') ||
      path.includes('/auth/reset-password');

    if (isAuthRoute) {
      const windowMs = 60 * 1000; // 1 minute
      const maxLimit = 12; // 12 login attempts per minute per IP

      const record = this.authHits.get(ip) || { count: 0, resetTime: now + windowMs };
      if (now > record.resetTime) {
        record.count = 1;
        record.resetTime = now + windowMs;
      } else {
        record.count += 1;
      }
      this.authHits.set(ip, record);

      res.setHeader('X-RateLimit-Limit', maxLimit);
      res.setHeader('X-RateLimit-Remaining', Math.max(0, maxLimit - record.count));
      res.setHeader('X-RateLimit-Reset', Math.ceil((record.resetTime - now) / 1000));

      if (record.count > maxLimit) {
        const retrySec = Math.ceil((record.resetTime - now) / 1000);
        return res.status(HttpStatus.TOO_MANY_REQUESTS).json({
          statusCode: 429,
          error: 'Too Many Requests',
          message: `Too many login/password verification attempts from your IP. For your security, please wait ${retrySec} seconds before trying again.`,
          retryAfterSeconds: retrySec,
        });
      }
    }

    // 2. High-Volume Tier: Single File Uploads (Max 30 uploads per minute per IP);
    // Chunked multipart upload parts are exempt from the 30/min throttle so multi-GB files upload smoothly.
    const isMultipartChunk = path.includes('/upload/multipart/');
    const isUploadRoute = !isMultipartChunk && (path.includes('/upload') || path.includes('/recording'));
    if (isUploadRoute) {
      const windowMs = 60 * 1000;
      const maxLimit = 30;

      const record = this.uploadHits.get(ip) || { count: 0, resetTime: now + windowMs };
      if (now > record.resetTime) {
        record.count = 1;
        record.resetTime = now + windowMs;
      } else {
        record.count += 1;
      }
      this.uploadHits.set(ip, record);

      if (record.count > maxLimit) {
        return res.status(HttpStatus.TOO_MANY_REQUESTS).json({
          statusCode: 429,
          error: 'Too Many Requests',
          message: 'Upload rate limit exceeded. Please wait a moment before uploading more files.',
        });
      }
    }

    // 3. Global Tier: General API Endpoints (Max 1500 requests per minute per IP)
    const windowMs = 60 * 1000;
    const globalLimit = 1500;

    const record = this.globalHits.get(ip) || { count: 0, resetTime: now + windowMs };
    if (now > record.resetTime) {
      record.count = 1;
      record.resetTime = now + windowMs;
    } else {
      record.count += 1;
    }
    this.globalHits.set(ip, record);

    if (record.count > globalLimit) {
      return res.status(HttpStatus.TOO_MANY_REQUESTS).json({
        statusCode: 429,
        error: 'Too Many Requests',
        message: 'API rate limit exceeded. Hadescore Security Shield temporarily paused requests from this client IP.',
      });
    }

    next();
  }
}

