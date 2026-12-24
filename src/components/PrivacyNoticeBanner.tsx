import React, { useEffect, useState } from 'react';
import type { LegalPageSlug } from '../game/legal';

const PRIVACY_ACK_KEY = 'termuwo_privacy_ack_v1';

interface PrivacyNoticeBannerProps {
  onOpenPrivacy: (slug: LegalPageSlug) => void;
}

export const PrivacyNoticeBanner: React.FC<PrivacyNoticeBannerProps> = ({ onOpenPrivacy }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const ack = window.localStorage.getItem(PRIVACY_ACK_KEY);
      if (ack !== '1') {
        setVisible(true);
      }
    } catch {
      // Abaikan jika localStorage diblokir
    }
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(PRIVACY_ACK_KEY, '1');
    } catch {
      // Abaikan
    }
    setVisible(false);
  };

  return (
    <div
      role="region"
      aria-label="Pemberitahuan privasi dan cookie"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#18181B]/95 text-[#FAF8F4] border-t border-[#3F3F46] px-4 py-2.5"
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 text-[11px] sm:text-xs">
        <p className="leading-snug text-[#E4E4E7]">
          Situs ini memakai cookie &amp; penyimpanan lokal untuk pengalaman bermain serta iklan.{' '}
          <a
            href="/kebijakan-privasi"
            onClick={(e) => {
              e.preventDefault();
              onOpenPrivacy('kebijakan-privasi');
            }}
            className="text-[#FDE08B] underline hover:text-white whitespace-nowrap"
          >
            Kebijakan Privasi
          </a>
        </p>
        <button
          type="button"
          onClick={handleDismiss}
          className="px-3 py-1 rounded bg-[#E5C158] text-[#1F1707] font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          Mengerti
        </button>
      </div>
    </div>
  );
};
