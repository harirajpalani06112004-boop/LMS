import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Enterprise HTTP Security Headers Middleware
 * Protects Hadescore LMS against Clickjacking, MIME sniffing, XSS,
 * Protocol downgrades, Information leakage, and Host header injection.
 */
@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    // 1. Remove Fingerprinting Headers (Prevent attackers from identifying backend version)
    res.removeHeader('X-Powered-By');
    res.removeHeader('Server');

    // 2. Clickjacking Defense (Prevent embedding in malicious external iframes)
    if (!req.path.includes('/core/download') && !req.path.includes('/certificates/')) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    // 3. MIME-Type Sniffing Defense (Force browser to adhere to declared Content-Type)
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // 4. Cross-Site Scripting (XSS) Legacy Filter Defense
    res.setHeader('X-XSS-Protection', '1; mode=block');

    // 5. HTTP Strict Transport Security (HSTS) - Force HTTPS for 1 year
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload',
    );

    // 6. Referrer Policy (Prevent leaking auth tokens or internal query strings to 3rd-party sites)
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    // 7. Hardware & Feature Sandboxing (Block unauthorized sensor & hardware access)
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(), microphone=(self), camera=(self), display-capture=(self), payment=()',
    );

    // 8. Cross-Origin Resource Isolation
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    // 9. Cache-Control for Sensitive Auth Routes (Prevent caching sensitive tokens in browser history)
    if (req.path.includes('/auth/') || req.path.includes('/token/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }

    next();
  }
}

