'use client';

import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store';
import AppRoutes from './routes/AppRoutes';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      refetchOnMount: true,
      retry: (failureCount, error: any) => {
        if (error?.response?.status === 401 || error?.response?.status === 403) return false;
        return failureCount < 1;
      },
      staleTime: 4000, // 4 Seconds - Instant UI cache delivery with immediate background sync
      gcTime: 1000 * 60 * 60, // 1 Hour cache retention
      placeholderData: (previousData: any) => previousData, // Eliminates full page reloads and UI flicker
    },
  },
});

export default function App() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#f8fbff]">
        <div className="h-8 w-8 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppRoutes />
          <Toaster 
            position="top-right" 
            toastOptions={{
              duration: 4000,
              style: {
                background: '#ffffff',
                color: '#0f172a',
                border: '1px solid rgba(226, 232, 240, 0.9)',
                borderRadius: '0.75rem',
                boxShadow: '0 10px 30px rgba(0,0,0,0.08), 0 0 10px rgba(16,185,129,0.08)',
              }
            }}
          />
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  );
}
