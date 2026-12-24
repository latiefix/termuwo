import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  footerCenter?: boolean;
  showFallbackGuide?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  footerCenter = false,
  showFallbackGuide = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonLabel = footerCenter
    ? 'Pasang App'
    : compact
    ? isIOS
      ? 'Pasang iOS'
      : 'Pasang App'
    : isIOS
    ? 'Pasang di iOS'
    : 'Pasang di Android / HP';

  const buttonClasses = footerCenter
    ? 'inline-flex items-center justify-center gap-1 font-cozy font-bold border border-[#4F7A48] bg-[#63945B] hover:brightness-105 text-white rounded-full px-2 py-0.5 text-[9.5px] sm:text-[11px] shadow-xs transition cursor-pointer whitespace-nowrap shrink-0'
    : compact
    ? 'flex items-center justify-center gap-1.5 font-cozy font-bold border-2 border-[#4F7A48] bg-[#63945B] hover:brightness-105 text-white shadow-sm transition cursor-pointer rounded-lg px-2 py-1 text-[10px] sm:text-xs whitespace-nowrap'
    : 'flex items-center justify-center gap-1.5 font-cozy font-bold border-2 border-[#4F7A48] bg-[#63945B] hover:brightness-105 text-white shadow-sm transition cursor-pointer rounded-2xl px-3.5 py-2 text-xs whitespace-nowrap';

  if (isInstallable) {
    return (
      <button
        type="button"
        id={footerCenter ? 'footer-pwa-install-btn' : undefined}
        onClick={() => void install()}
        className={buttonClasses}
        title="Pasang TerMuWo sebagai aplikasi di HP / Desktop"
      >
        <span>📲</span>
        <span>{buttonLabel}</span>
      </button>
    );
  }

  if (isIOS || showFallbackGuide) {
    return (
      <>
        <button
          type="button"
          id={footerCenter ? 'footer-pwa-install-btn' : undefined}
          onClick={() => setShowGuide(true)}
          className={
            footerCenter
              ? buttonClasses
              : `flex items-center justify-center gap-1.5 font-cozy font-bold border border-[#D4C5B0] bg-[#FFFDF8] hover:bg-white text-[#5C4D3C] shadow-xs transition cursor-pointer whitespace-nowrap ${
                  compact
                    ? 'rounded-lg px-2 py-1 text-[10px] sm:text-xs'
                    : 'rounded-2xl px-3.5 py-2 text-xs'
                }`
          }
          title="Panduan memasang TerMuWo di Layar Utama"
        >
          <span>📲</span>
          <span>{buttonLabel}</span>
        </button>

        {showGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2A22]/65 p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-[#F4EFE6] border-2 border-[#D4C5B0] p-5 shadow-2xl text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <h3
                id="pwa-install-guide-title"
                className="font-cozy font-bold text-base text-[#4A3F35]"
              >
                {isIOS
                  ? '📲 Pasang TerMuWo di iPhone / iPad'
                  : '📲 Pasang TerMuWo sebagai Aplikasi'}
              </h3>
              {isIOS ? (
                <p className="mt-2 text-xs text-[#6E5D4B] leading-relaxed">
                  1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah bawah Safari.
                  <br />
                  2. Gulir ke bawah lalu pilih{' '}
                  <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </p>
              ) : (
                <p className="mt-2 text-xs text-[#6E5D4B] leading-relaxed">
                  <strong>Android (Chrome / Edge):</strong> Ketuk ikon menu <strong>⋮</strong> di
                  pojok kanan atas lalu pilih <strong>Instal aplikasi / Tambahkan ke layar utama</strong>.
                  <br />
                  <br />
                  <strong>Desktop:</strong> Klik ikon <strong>Instal (🖥️+)</strong> di sisi kanan
                  bilah alamat browser.
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-4 w-full btn-cozy font-cozy font-bold py-2 rounded-2xl text-xs cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
