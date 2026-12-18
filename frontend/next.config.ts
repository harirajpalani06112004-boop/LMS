import type { NextConfig } from "next";
import os from "os";

// Automatically include all active local IPv4 addresses and tunnel origins
const getLocalDevOrigins = (): string[] => {
  const origins: string[] = [
    'localhost',
    '127.0.0.1',
    '0.0.0.0',
    '*.loca.lt',
    '*.ngrok-free.app',
  ];

  // Whitelist all common local subnet IPs (192.168.1.x, 192.168.0.x, 10.0.0.x) without ports
  for (let i = 1; i <= 254; i++) {
    origins.push(`192.168.1.${i}`);
    origins.push(`192.168.0.${i}`);
    origins.push(`10.0.0.${i}`);
  }

  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          origins.push(iface.address);
        }
      }
    }
  } catch {}

  return Array.from(new Set(origins));
};

const nextConfig: NextConfig = {
  reactStrictMode: false,
  skipTrailingSlashRedirect: true,
  devIndicators: false,
  allowedDevOrigins: getLocalDevOrigins(),
  experimental: {
    proxyTimeout: 300000, // 5 minutes timeout for large video/file uploads via proxy
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL || 'https://lms-uzhy.onrender.com';
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
