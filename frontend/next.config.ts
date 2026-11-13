import type { NextConfig } from "next";
import os from "os";

// Automatically include all active local IPv4 addresses and tunnel origins
const getLocalDevOrigins = (): string[] => {
  const origins: string[] = [
    'localhost',
    'localhost:3000',
    '127.0.0.1',
    '127.0.0.1:3000',
    '0.0.0.0',
    '0.0.0.0:3000',
    '*.loca.lt',
  ];

  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          origins.push(iface.address);
          origins.push(`${iface.address}:3000`);
        }
      }
    }
  } catch {}

  // Fallback & common IPs
  origins.push('192.168.1.111', '192.168.1.111:3000', '192.168.1.106', '192.168.1.113', '192.168.1.110');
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
    return [
      {
        source: '/api/:path*',
        destination: 'http://127.0.0.1:8000/api/:path*',
      },
    ];
  },
};

export default nextConfig;
