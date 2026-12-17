import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';

export interface PlatformBranding {
  title: string;
  subtitle: string;
  logo_url: string;
  primary_color?: string;
}

export const DEFAULT_BRANDING: PlatformBranding = {
  title: 'HADESCORE',
  subtitle: 'Learn • Build • Grow',
  logo_url: '/logo.png?v=4',
  primary_color: '#009e86',
};

const STORAGE_KEY = 'hadescore_platform_branding';
const BRANDING_TTL_MS = 5 * 60 * 1000;
let lastFetchedAt = 0;
let inflightBrandingFetch: Promise<PlatformBranding | null> | null = null;

export const getCachedBranding = (): PlatformBranding => {
  if (typeof window === 'undefined') return DEFAULT_BRANDING;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        title: parsed.title || DEFAULT_BRANDING.title,
        subtitle: parsed.subtitle || DEFAULT_BRANDING.subtitle,
        logo_url: parsed.logo_url || DEFAULT_BRANDING.logo_url,
        primary_color: parsed.primary_color || DEFAULT_BRANDING.primary_color,
      };
    }
  } catch {
    // Ignore JSON errors
  }
  return DEFAULT_BRANDING;
};

export const setCachedBranding = (branding: Partial<PlatformBranding>) => {
  if (typeof window === 'undefined') return;
  try {
    const current = getCachedBranding();
    const updated = { ...current, ...branding };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('branding-updated', { detail: updated }));
  } catch {
    // Ignore storage errors
  }
};

export const useBranding = () => {
  const [branding, setBranding] = useState<PlatformBranding>(getCachedBranding);

  const fetchBranding = useCallback(async (force: boolean = false) => {
    if (!force && lastFetchedAt && Date.now() - lastFetchedAt < BRANDING_TTL_MS) {
      return;
    }
    try {
      if (!inflightBrandingFetch || force) {
        inflightBrandingFetch = api
          .get('core/branding/')
          .then((res) => {
            if (!res.data) return null;
            const fresh: PlatformBranding = {
              title: res.data.title || DEFAULT_BRANDING.title,
              subtitle: res.data.subtitle || DEFAULT_BRANDING.subtitle,
              logo_url: res.data.logo_url || DEFAULT_BRANDING.logo_url,
              primary_color: res.data.primary_color || DEFAULT_BRANDING.primary_color,
            };
            lastFetchedAt = Date.now();
            localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
            return fresh;
          })
          .finally(() => {
            inflightBrandingFetch = null;
          });
      }
      const fresh = await inflightBrandingFetch;
      if (fresh) {
        setBranding(fresh);
      }
    } catch {
      // Keep cached or default on error
    }
  }, []);

  useEffect(() => {
    fetchBranding();

    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<PlatformBranding>;
      if (custom.detail) {
        setBranding(custom.detail);
      } else {
        setBranding(getCachedBranding());
      }
    };

    window.addEventListener('branding-updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('branding-updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [fetchBranding]);

  // Synchronize browser document title & favicon in real-time
  useEffect(() => {
    if (typeof document === 'undefined') return;

    if (branding.title) {
      const tag = branding.subtitle ? ` - ${branding.subtitle}` : ' - LMS';
      document.title = `${branding.title}${tag}`;
    }

    if (branding.logo_url) {
      let iconLink: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!iconLink) {
        iconLink = document.createElement('link');
        iconLink.type = 'image/png';
        iconLink.rel = 'shortcut icon';
        document.getElementsByTagName('head')[0]?.appendChild(iconLink);
      }
      iconLink.href = branding.logo_url;
    }
  }, [branding.title, branding.subtitle, branding.logo_url]);

  return {
    branding,
    setCachedBranding,
    refetchBranding: () => fetchBranding(true),
  };
};

export default useBranding;

