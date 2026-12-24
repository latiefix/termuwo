import { useEffect, useState } from 'react';

export interface IndonesianClockSnapshot {
  fullLabel: string;
  compactLabel: string;
  timeLabel: string;
}

export function formatIndonesianDateTime(date: Date): IndonesianClockSnapshot {
  try {
    const fullDate = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);

    const shortDate = new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);

    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    const timeLabel = `${hh}:${mm}:${ss}`;

    return {
      fullLabel: `${fullDate} • ${timeLabel}`,
      compactLabel: `${shortDate} • ${timeLabel}`,
      timeLabel,
    };
  } catch {
    const fallbackTime = date.toTimeString().slice(0, 8);
    return {
      fullLabel: `${date.toLocaleDateString('id-ID')} • ${fallbackTime}`,
      compactLabel: `${date.toLocaleDateString('id-ID')} • ${fallbackTime}`,
      timeLabel: fallbackTime,
    };
  }
}

export function useIndonesianClock(): IndonesianClockSnapshot {
  const [snapshot, setSnapshot] = useState<IndonesianClockSnapshot>(() =>
    formatIndonesianDateTime(new Date())
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setSnapshot(formatIndonesianDateTime(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return snapshot;
}
