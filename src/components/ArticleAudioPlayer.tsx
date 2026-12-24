import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface ArticleAudioPlayerProps {
  title: string;
  summary: string;
  paragraphs: string[];
  articleSlug: string;
  readMinutes?: number;
}

const RATES = [1, 1.25, 1.5] as const;

function pickIndonesianVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const exactId = voices.find((v) => v.lang.toLowerCase() === 'id-id');
  if (exactId) return exactId;
  const anyId = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
  if (anyId) return anyId;
  const msId = voices.find((v) => /indonesia|bahasa/i.test(v.name));
  return msId || voices[0] || null;
}

export const ArticleAudioPlayer: React.FC<ArticleAudioPlayerProps> = ({
  title,
  summary,
  paragraphs,
  articleSlug,
  readMinutes,
}) => {
  const [supported, setSupported] = useState(true);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [rateIdx, setRateIdx] = useState(0);
  const [notice, setNotice] = useState('');
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const speechText = useMemo(() => {
    return [title, summary, ...paragraphs].filter(Boolean).join('. ');
  }, [title, summary, paragraphs]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Abaikan jika speechSynthesis dibatasi browser
      }
    }
    utteranceRef.current = null;
    setStatus('idle');
  }, []);

  useEffect(() => {
    const ok = typeof window !== 'undefined' && 'speechSynthesis' in window;
    setSupported(ok);
  }, []);

  // Hentikan audio otomatis saat berpindah artikel atau keluar halaman
  useEffect(() => {
    stopSpeech();
    setNotice('');
    return () => stopSpeech();
  }, [articleSlug, stopSpeech]);

  const startSpeech = (nextRate: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setNotice('Peramban tidak mendukung fitur baca suara.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(speechText);
      utter.lang = 'id-ID';
      utter.rate = nextRate;
      const voices = window.speechSynthesis.getVoices();
      const chosen = pickIndonesianVoice(voices);
      if (chosen) utter.voice = chosen;
      utter.onstart = () => {
        setStatus('playing');
        setNotice('');
      };
      utter.onend = () => {
        setStatus('idle');
        utteranceRef.current = null;
      };
      utter.onerror = () => {
        setStatus('idle');
        utteranceRef.current = null;
      };
      utteranceRef.current = utter;
      window.speechSynthesis.speak(utter);
      setStatus('playing');
    } catch {
      setNotice('Gagal memutar suara di perangkat ini.');
      setStatus('idle');
    }
  };

  const handleTogglePlay = () => {
    if (!supported) {
      setNotice('Peramban Anda belum mendukung baca suara otomatis.');
      return;
    }
    if (status === 'playing') {
      try {
        window.speechSynthesis.pause();
        setStatus('paused');
      } catch {
        stopSpeech();
      }
      return;
    }
    if (status === 'paused') {
      try {
        window.speechSynthesis.resume();
        setStatus('playing');
      } catch {
        startSpeech(RATES[rateIdx]);
      }
      return;
    }
    startSpeech(RATES[rateIdx]);
  };

  const handleCycleRate = () => {
    const nextIdx = (rateIdx + 1) % RATES.length;
    setRateIdx(nextIdx);
    if (status === 'playing' || status === 'paused') {
      startSpeech(RATES[nextIdx]);
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5" role="group" aria-label="Pemutar audio berita">
      <button
        type="button"
        onClick={handleTogglePlay}
        aria-pressed={status === 'playing'}
        aria-label={
          status === 'playing'
            ? 'Jeda pembacaan berita'
            : status === 'paused'
            ? 'Lanjutkan pembacaan berita'
            : 'Dengarkan berita untuk aksesibilitas suara'
        }
        className={`inline-flex items-center gap-2 h-8 px-3 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          status === 'playing'
            ? 'bg-[#1B4332] border-[#1B4332] text-white'
            : 'bg-white border-[#D6D0C4] text-[#1B4332] hover:bg-[#EDF5F0]'
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="w-3.5 h-3.5 shrink-0"
        >
          {status === 'playing' ? (
            <path d="M5.5 4h3v12h-3V4zm6 0h3v12h-3V4z" />
          ) : (
            <path d="M10 3.25a.75.75 0 0 0-.75.75v12a.75.75 0 0 0 1.28.53l4.72-4.72v-3.62L10.53 3.47a.75.75 0 0 0-.53-.22zM3 8a1 1 0 0 1 1-1h3v6H4a1 1 0 0 1-1-1V8zm13.47-.47a.75.75 0 0 1 1.06 0 4.5 4.5 0 0 1 0 6.36.75.75 0 0 1-1.06-1.06 3 3 0 0 0 0-4.24.75.75 0 0 1 0-1.06z" />
          )}
        </svg>
        <span>
          {status === 'playing'
            ? 'Jeda Audio'
            : status === 'paused'
            ? 'Lanjutkan'
            : 'Dengarkan Berita'}
        </span>
        {status === 'idle' && typeof readMinutes === 'number' && readMinutes > 0 && (
          <span className="text-[11px] font-normal text-[#71717A] tabular-nums">
            · ~{readMinutes} mnt
          </span>
        )}
      </button>

      {status !== 'idle' && (
        <>
          <button
            type="button"
            onClick={handleCycleRate}
            aria-label={`Ubah kecepatan baca suara, saat ini ${RATES[rateIdx]}x`}
            className="h-8 px-2.5 rounded-md border border-[#D6D0C4] bg-white text-[11px] font-semibold text-[#52525B] hover:bg-[#F3EFE6] cursor-pointer tabular-nums whitespace-nowrap"
          >
            {RATES[rateIdx]}×
          </button>
          <button
            type="button"
            onClick={stopSpeech}
            aria-label="Hentikan pembacaan berita"
            className="h-8 px-2.5 rounded-md border border-[#D6D0C4] bg-white text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap"
          >
            Berhenti
          </button>
        </>
      )}

      <span className="sr-only" aria-live="polite">
        {status === 'playing'
          ? 'Sedang membacakan berita.'
          : status === 'paused'
          ? 'Pembacaan berita dijeda.'
          : notice}
      </span>
      {notice && <span className="text-[11px] text-[#9A3412]">{notice}</span>}
    </div>
  );
};
