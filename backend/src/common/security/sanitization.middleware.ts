import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Deep Input Sanitization & Anti-Injection Middleware
 * Protects Hadescore LMS from Prototype Pollution, Cross-Site Scripting (XSS),
 * Path Traversal, Null Byte Injections, and Malicious Input Payloads.
 */
@Injectable()
export class SanitizationMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    if (req.body && typeof req.body === 'object') {
      try {
        req.body = this.sanitizeObject(req.body);
      } catch {}
    }

    if (req.query && typeof req.query === 'object') {
      try {
        this.mutateAndSanitize(req.query);
      } catch {}
    }

    if (req.params && typeof req.params === 'object') {
      try {
        this.mutateAndSanitize(req.params);
      } catch {}
    }

    next();
  }

  private mutateAndSanitize(obj: Record<string, any>) {
    for (const key of Object.keys(obj)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        delete obj[key];
        continue;
      }
      const val = obj[key];
      if (typeof val === 'string') {
        obj[key] = this.sanitizeValue(val);
      } else if (typeof val === 'object' && val !== null) {
        this.mutateAndSanitize(val);
      }
    }
  }

  private sanitizeObject(target: any): any {
    if (!target || typeof target !== 'object') {
      return this.sanitizeValue(target);
    }

    if (Array.isArray(target)) {
      return target.map((item) => this.sanitizeObject(item));
    }

    const clean: Record<string, any> = {};
    for (const key of Object.keys(target)) {
      // 1. Prototype Pollution Defense: Prevent poisoning Object.prototype
      if (
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype'
      ) {
        continue;
      }

      // 2. Path Traversal & Null Byte Sanitization on Keys
      const cleanKey = key.replace(/\0/g, '').replace(/(\.\.[\/\\])/g, '');
      clean[cleanKey] = this.sanitizeObject(target[key]);
    }

    return clean;
  }

  private sanitizeValue(val: any): any {
    if (typeof val !== 'string') return val;

    // A. Strip Null Bytes (Used by attackers to bypass file extensions and SQL parser boundaries)
    let sanitized = val.replace(/\0/g, '');

    // B. Strip Script Tags & JavaScript Pseudo-Protocols to prevent Stored XSS
    sanitized = sanitized
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/javascript:[^"']*/gi, '')
      .replace(/\s(on\w+)=["'][^"']*["']/gi, '');

    return sanitized;
  }
}
