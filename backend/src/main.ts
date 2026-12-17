import * as dns from 'dns';
import * as net from 'net';

// Force IPv4-first DNS and disable Node's 250ms Happy Eyeballs timeout
// which otherwise drops cross-region MySQL/SMTP TCP handshakes.
dns.setDefaultResultOrder('ipv4first');
if (typeof net.setDefaultAutoSelectFamily === 'function') {
  net.setDefaultAutoSelectFamily(false);
}
if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import { json, urlencoded, static as expressStatic } from 'express';
import compression from 'compression';
import * as path from 'path';
import {
  SecurityHeadersMiddleware,
  RateLimiterMiddleware,
  SanitizationMiddleware,
} from './common/security';

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception thrown:', err);
});

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  // Enable HTTP Gzip/Deflate compression for API JSON & text responses (~75-85% bandwidth reduction)
  app.use(
    compression({
      threshold: 1024,
      filter: (req, res) => {
        if (req.headers['x-no-compression'] || req.headers.range) return false;
        return compression.filter(req, res);
      },
    }),
  );

  // 1. Enterprise Security Layer: HTTP Hardening & Anti-Clickjacking Headers
  const securityHeaders = new SecurityHeadersMiddleware();
  app.use(securityHeaders.use.bind(securityHeaders));

  // 2. Enterprise Security Layer: Adaptive Rate Limiter & Anti-Brute-Force Shield
  const rateLimiter = new RateLimiterMiddleware();
  app.use(rateLimiter.use.bind(rateLimiter));

  // 3. Enterprise Security Layer: Prototype Pollution & XSS Input Sanitizer
  const sanitization = new SanitizationMiddleware();
  app.use(sanitization.use.bind(sanitization));

  // Support up to 1024MB (1GB) for high-definition video lessons, project archives, and attachments
  app.use(json({ limit: '1024mb' }));
  app.use(urlencoded({ extended: true, limit: '1024mb' }));

  // Prefix all REST endpoints with /api to match DRF contracts
  app.setGlobalPrefix('api');

  // Serve static media (uploads, structured courses, and meeting recordings) with safe non-indexing options and HTTP 206 streaming
  const frontendPublic = path.resolve(__dirname, '../../frontend/public');
  const backendRoot = path.resolve(__dirname, '..');
  const safeStaticOptions = {
    dotfiles: 'ignore' as const,
    index: false, // Prevent directory listing attacks
    etag: true,
    maxAge: '1d',
    setHeaders: (res: any) => {
      // Force inline media streaming (prevents browser auto-download prompts)
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'private, no-transform, max-age=86400');
    },
  };
  app.use('/uploads', expressStatic(path.join(frontendPublic, 'uploads'), safeStaticOptions));
  app.use('/uploads', expressStatic(path.join(backendRoot, 'uploads'), safeStaticOptions));
  app.use('/media', expressStatic(path.join(backendRoot, 'uploads'), safeStaticOptions));
  app.use('/courses', expressStatic(path.join(frontendPublic, 'courses'), safeStaticOptions));
  app.use('/courses', expressStatic(path.join(backendRoot, 'courses'), safeStaticOptions));
  app.use('/recordings', expressStatic(path.join(frontendPublic, 'recordings'), safeStaticOptions));
  app.use('/recordings', expressStatic(path.join(backendRoot, 'recordings'), safeStaticOptions));

  // 4. Enterprise Security Layer: Hardened CORS Policy
  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, server-to-server, curl)
      if (!origin) return callback(null, true);

      const allowedExact = [
        'https://lms.hadescoretech.com',
        'https://www.lms.hadescoretech.com',
        'https://hadescoretech.com',
        'https://www.hadescoretech.com',
        'https://apex-lms.hadescore.com',
        'https://lms-student-v2lg.onrender.com',
        'http://localhost:3000',
        'http://localhost:5173',
        'http://localhost:5174',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:5174',
      ];

      const envFrontend = process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.replace(/\/+$/, '')] : [];
      const envAllowed = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim().replace(/\/+$/, '')) : [];

      const isTrustedDomain =
        process.env.ALLOWED_ORIGINS === '*' ||
        allowedExact.includes(origin) ||
        envFrontend.includes(origin) ||
        envAllowed.includes(origin) ||
        origin.endsWith('.hadescoretech.com') ||
        origin.endsWith('.onrender.com') ||
        origin.endsWith('.loca.lt');

      // Allow trusted local Wi-Fi subnets for multi-device testing (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
      const isPrivateSubnet =
        /^http:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(origin);

      if (isTrustedDomain || isPrivateSubnet) {
        callback(null, true);
      } else {
        // Block untrusted foreign origins from accessing with credentials
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Range', 'X-Requested-With'],
    exposedHeaders: [
      'Content-Range',
      'Content-Length',
      'Accept-Ranges',
      'Content-Disposition',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const port = process.env.PORT || 8000;
  const server = await app.listen(port, '0.0.0.0');
  // Disable Node's default request timeout so multi-GB uploads/streams never disconnect prematurely
  if (server && typeof server.requestTimeout === 'number') {
    server.requestTimeout = 0;
  }
  logger.log(`Hadescore LMS NestJS Backend is running on: http://localhost:${port}/api`);
}

bootstrap().catch((err) => {
  new Logger('Bootstrap').error('Fatal error during application bootstrap', err);
  process.exit(1);
});
