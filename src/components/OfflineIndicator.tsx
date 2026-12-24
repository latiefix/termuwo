import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-8 right-2.5 z-30 flex items-center gap-1.5 rounded-full bg-[#B84A42]/95 border border-[#872E28] px-3 py-1 text-[10px] sm:text-[11px] font-cozy font-bold text-white shadow-md pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <span className="h-2 w-2 rounded-full bg-[#FFE082] shrink-0" />
      <span>Offline • Tersimpan Lokal</span>
    </div>
  );
};
