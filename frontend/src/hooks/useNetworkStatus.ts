import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Zap, WifiOff } from 'lucide-react';

export const useNetworkStatus = () => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('Network reconnected! Synchronizing data...', {
        id: 'network-status',
        duration: 3000,
        icon: React.createElement(Zap, { size: 16, className: 'text-emerald-500' }),
      });
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast.error('Network connection lost. Retrying in background...', {
        id: 'network-status',
        duration: 5000,
        icon: React.createElement(WifiOff, { size: 16, className: 'text-rose-500' }),
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
};
