import React, { useEffect, useRef, useState } from 'react';
import { buildArticlePath, type ArticleRecord } from '../game/articles';
import type { AppRuntimeConfig } from '../game/config';
import { sanitizeSafeHttpsUrl } from '../game/config';
import type { LegalPageSlug } from '../game/legal';
import type { NewsTopicDef, NewsTopicSlug } from '../game/portalLayout';
import type { FriendChallenge } from '../game/share';
import { emitTrackingEvent } from './TrackingScripts';

interface PortalHeaderProps {
  runtimeConfig: AppRuntimeConfig;
  activeMaxWaves: number;
  isHome: boolean;
  activeTopics: NewsTopicDef[];
  activeTopic: NewsTopicSlug;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  tickerArticles: ArticleRecord[];
  onOpenArticle: (article: ArticleRecord) => void;
  guardInput: string;
  guardValidation: { valid: boolean; name: string; reason?: 'length' | 'forbidden' };
  usernameInputRef: React.RefObject<HTMLInputElement | null>;
  incomingChallenge: FriendChallenge | null;
  onDismissChallenge: () => void;
  onGuardInputChange: (val: string) => void;
  onStartGame: () => void;
  onNavigateHome: (topic?: NewsTopicSlug) => void;
  onNavigateLegal: (slug: LegalPageSlug) => void;
  onScrollToLeaderboard: () => void;
  onFocusPlay: () => void;
}

export const PortalHeader: React.FC<PortalHeaderProps> = ({
  runtimeConfig,
  activeMaxWaves,
  isHome,
  activeTopics,
  activeTopic,
  searchQuery,
  onSearchQueryChange,
  tickerArticles,
  onOpenArticle,
  guardInput,
  guardValidation,
  usernameInputRef,
  incomingChallenge,
  onDismissChallenge,
  onGuardInputChange,
  onStartGame,
  onNavigateHome,
  onNavigateLegal,
  onScrollToLeaderboard,
  onFocusPlay,
}) => {
  const [bannerError, setBannerError] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const shortTitle = runtimeConfig.branding.shortTitle || 'TerMuWo';
  const gameTitle = runtimeConfig.branding.gameTitle || 'TerMuWo: Termul vs. Terwo';
  const safeSponsorUrl = sanitizeSafeHttpsUrl(
    runtimeConfig.ads.smartLinkUrl,
    'https://termuwo.app'
  );

  // Putar headline Sorotan Hari Ini secara halus setiap 5 detik (hormati prefers-reduced-motion)
  useEffect(() => {
    if (!isHome || tickerArticles.length <= 1 || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerArticles.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [isHome, tickerArticles.length]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const currentTicker = tickerArticles[tickerIdx % Math.max(1, tickerArticles.length)] || null;

  return (
    <>
      {/* 1. PALING ATAS (Hanya di Beranda): Bar Sponsor Ringkas tanpa kilatan silau */}
      {isHome && runtimeConfig.ads.enableMenuSmartLink && runtimeConfig.ads.enableHeaderSponsorStrip && (
        /* URL_SMARTLINK_ANDA: Diambil dari pengaturan Admin (/admin > Iklan) */
        <a
          href={safeSponsorUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          data-placement="top-sponsor-strip"
          onClick={() => emitTrackingEvent('ad_click', { placement: 'header_strip' })}
          className="block w-full bg-[#F3EFE6] hover:bg-[#ECE5D8] border-b border-[#E5E0D5] no-underline transition-colors cursor-pointer"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3 text-[11px] sm:text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold uppercase tracking-wider text-[10px] text-[#78350F] shrink-0">
                Sponsor · TerMuWo News
              </span>
              <span aria-hidden="true" className="text-[#A8A29E] shrink-0">
                ·
              </span>
              <span className="text-[#3F3F46] font-medium truncate">
                {runtimeConfig.ads.smartLinkCopyMenu || 'Penawaran & info populer hari ini'}
              </span>
            </div>
            <span className="font-bold text-[#1B4332] whitespace-nowrap shrink-0 inline-flex items-center gap-1">
              <span>Kunjungi</span>
              <span className="ad-arrow-glide" aria-hidden="true">
                →
              </span>
            </span>
          </div>
        </a>
      )}

      {/* 2. BANNER GAME DI BERANDA (Di halaman artikel dihilangkan agar hanya ada 2 banner utama di dalam artikel) */}
      {isHome && (
        <section
          aria-label="Banner Game TerMuWo"
          className="relative w-full bg-[#163020] text-white border-b border-[#254A33] overflow-hidden"
        >
          {/* Ilustrasi ringkas di atas — proporsional UX/UI pada mobile, tablet & desktop */}
          {!bannerError && (
            <div className="w-full bg-[#0F2417]">
              <div className="w-full max-w-6xl mx-auto sm:px-6">
                <div className="relative w-full h-[126px] sm:h-[164px] lg:h-[192px] overflow-hidden bg-[#163020]">
                  <img
                    src="/og-banner.webp"
                    alt="Ilustrasi game TerMuWo: Kuda Prabowo, Padi MBG, Sawit Kopdes, Garuda Danantara, dan Raja Termul"
                    width={1200}
                    height={630}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#163020] to-transparent pointer-events-none" />
                </div>
              </div>
            </div>
          )}

          {/* Panel judul game + input nama + tombol rata tengah di bagian bawah untuk semua perangkat */}
          <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-2.5 pb-3.5 text-center">
            {incomingChallenge && (
              <div
                id="friend-challenge-banner"
                role="status"
                className="mb-2.5 rounded-md bg-[#0F2417]/90 border border-[#E5C158]/60 px-3 py-2 flex items-center justify-between gap-3 text-xs text-left backdrop-blur-sm"
              >
                <p className="text-[#FAF8F4] leading-snug tabular-nums">
                  <strong className="text-[#FDE08B]">
                    Tantangan dari {incomingChallenge.challengerName}:
                  </strong>{' '}
                  {incomingChallenge.won ? 'Menang' : 'Bertahan'} Gel.{' '}
                  {incomingChallenge.wave}/{activeMaxWaves} · skor{' '}
                  <strong>{incomingChallenge.score.toLocaleString('id-ID')}</strong>.
                </p>
                <button
                  type="button"
                  aria-label="Tutup banner tantangan teman"
                  onClick={onDismissChallenge}
                  className="text-[#E5E0D5] hover:text-white font-bold px-1.5 cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
            )}

            <div className="flex flex-col items-center gap-2">
              <div className="min-w-0">
                <div className="text-[10.5px] sm:text-[11px] font-medium text-[#FDE08B] leading-tight">
                  Game Strategi Gratis · {activeMaxWaves} Gelombang · Tanpa Login
                </div>
                <h2 className="font-cozy font-bold text-lg sm:text-xl text-white leading-tight mt-0.5">
                  {gameTitle}
                </h2>
                <p className="text-[11.5px] sm:text-xs text-[#E4ECE7] mt-0.5 line-clamp-1">
                  {runtimeConfig.branding.heroBadgeText ||
                    'Siasat Hebat Sang Presiden Mengalahkan Raja Termul'}
                </p>
              </div>

              <div
                id="play-card"
                className="w-full max-w-lg mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 mt-0.5"
              >
                <div className="flex flex-col flex-1 min-w-0">
                  <label htmlFor="username-input" className="sr-only">
                    Nama Penjaga Kebun
                  </label>
                  <input
                    ref={usernameInputRef}
                    type="text"
                    id="username-input"
                    maxLength={16}
                    value={guardInput}
                    onChange={(e) => onGuardInputChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onStartGame();
                    }}
                    placeholder="Nama penjaga (min. 2 huruf)"
                    className="h-9 sm:h-10 w-full px-3 rounded-md bg-white text-[#18181B] placeholder:text-[#71717A] text-sm font-medium text-center sm:text-left border border-transparent focus:border-[#E5C158] focus:outline-none"
                  />
                  {!guardValidation.valid && guardInput.trim().length > 0 && (
                    <span id="username-error" className="text-[10.5px] text-[#FCA5A5] mt-0.5">
                      {guardValidation.reason === 'forbidden'
                        ? 'Nama tidak diperbolehkan.'
                        : 'Minimal 2 huruf.'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  id="start-btn"
                  data-start="true"
                  disabled={!guardValidation.valid}
                  onClick={onStartGame}
                  className="h-9 sm:h-10 px-6 rounded-md bg-[#E5C158] hover:brightness-105 disabled:opacity-60 disabled:cursor-not-allowed text-[#1F1707] font-cozy font-bold text-sm transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {guardValidation.valid ? 'Mainkan Gratis' : 'Isi Nama'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. TOP MENU / NAVIGASI HEADER TUNGGAL (Sticky saat di-scroll + Mini-banner Game) */}
      <header className="sticky top-0 z-40 w-full bg-[#FAF8F4]/97 backdrop-blur-md border-b border-[#E5E0D5] shadow-[0_1px_8px_rgba(24,24,27,0.04)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3 md:gap-6">
          {/* Zona 1: Wordmark Berita Resmi ("TerMuWo News") */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onSearchQueryChange('');
              setSearchOpen(false);
              onNavigateHome('all');
            }}
            className="flex items-baseline gap-1.5 no-underline whitespace-nowrap shrink-0"
          >
            <span className="font-serif-editorial font-bold text-xl sm:text-2xl tracking-tight text-[#18181B]">
              {shortTitle}
            </span>
            <span className="font-editorial font-bold text-[11px] sm:text-xs uppercase tracking-[0.16em] text-[#9A3412]">
              News
            </span>
          </a>

          {/* Zona 2: Navigasi Rubrik Berita Sungguhan (Desktop) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-5 text-[13px] font-medium text-[#52525B]"
          >
            <button
              type="button"
              onClick={() => {
                onSearchQueryChange('');
                onNavigateHome('all');
              }}
              className={`hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                isHome && activeTopic === 'all' && !searchQuery
                  ? 'text-[#1B4332] font-semibold border-b border-[#1B4332]'
                  : ''
              }`}
            >
              Beranda
            </button>
            {activeTopics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => {
                  onSearchQueryChange('');
                  onNavigateHome(topic.id);
                }}
                className={`hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                  isHome && activeTopic === topic.id
                    ? 'text-[#1B4332] font-semibold border-b border-[#1B4332]'
                    : ''
                }`}
              >
                {topic.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onScrollToLeaderboard}
              className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
            >
              Peringkat
            </button>
            <button
              type="button"
              onClick={() => onNavigateLegal('tentang')}
              className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
            >
              Redaksi
            </button>
          </nav>

          {/* Zona 3: Tombol Cari Berita & Aksi Game */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Cari berita"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((prev) => !prev)}
              className={`h-9 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                searchOpen || searchQuery
                  ? 'border-[#1B4332] bg-[#EDF5F0] text-[#1B4332]'
                  : 'border-[#D6D0C4] bg-white text-[#3F3F46] hover:bg-[#F3EFE6]'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="w-3.5 h-3.5"
              >
                <circle cx="9" cy="9" r="5.5" />
                <path d="M13.2 13.2L17 17" strokeLinecap="round" />
              </svg>
              <span className="hidden sm:inline">Cari</span>
            </button>

            <button
              type="button"
              onClick={onFocusPlay}
              aria-label={`Mainkan Game ${shortTitle}`}
              className="group h-9 pl-1 pr-2.5 sm:pr-3 rounded-lg bg-[#163020] hover:bg-[#1B4332] border border-[#254A33] text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img
                src="/og-banner.webp"
                alt=""
                aria-hidden="true"
                width={1200}
                height={630}
                decoding="async"
                className="w-10 h-7 rounded object-cover border border-[#E5C158]/50 shrink-0"
              />
              <span className="flex flex-col items-start leading-none text-left">
                <span className="hidden sm:inline text-[9px] uppercase tracking-wider text-[#FDE08B] font-semibold">
                  Game {shortTitle}
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-white group-hover:underline">
                  Mainkan
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Sub-bar Rubrik Scrollable untuk Mobile & Tablet */}
        <nav
          aria-label="Rubrik berita mobile"
          className="lg:hidden border-t border-[#EFEAE0] bg-[#FAF8F4]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-10 flex items-center gap-5 overflow-x-auto cozy-scroll text-xs font-medium text-[#52525B]">
            <button
              type="button"
              onClick={() => {
                onSearchQueryChange('');
                onNavigateHome('all');
              }}
              className={`whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                isHome && activeTopic === 'all' && !searchQuery
                  ? 'text-[#1B4332] font-semibold border-b-2 border-[#1B4332]'
                  : ''
              }`}
            >
              Beranda
            </button>
            {activeTopics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => {
                  onSearchQueryChange('');
                  onNavigateHome(topic.id);
                }}
                className={`whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                  isHome && activeTopic === topic.id
                    ? 'text-[#1B4332] font-semibold border-b-2 border-[#1B4332]'
                    : ''
                }`}
              >
                {topic.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onScrollToLeaderboard}
              className="whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
            >
              Peringkat
            </button>
            <button
              type="button"
              onClick={() => onNavigateLegal('tentang')}
              className="whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
            >
              Redaksi
            </button>
          </div>
        </nav>

        {/* Kotak Pencarian Berita Expandable */}
        {(searchOpen || searchQuery.length > 0) && (
          <div className="border-t border-[#E5E0D5] bg-white">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isHome) onNavigateHome('all');
              }}
              className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2"
            >
              <label htmlFor="news-search-input" className="sr-only">
                Cari berita
              </label>
              <input
                ref={searchInputRef}
                id="news-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchQueryChange(e.target.value);
                  if (!isHome) onNavigateHome('all');
                }}
                placeholder="Cari berita politik, hukum, ekonomi, cek fakta..."
                className="flex-1 h-9 px-3 rounded-md border border-[#D6D0C4] bg-[#FAF8F4] text-sm text-[#18181B] placeholder:text-[#71717A] focus:outline-none focus:border-[#1B4332]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchQueryChange('')}
                  className="h-9 px-3 rounded-md border border-[#D6D0C4] text-xs font-medium text-[#52525B] hover:bg-[#F3EFE6] cursor-pointer whitespace-nowrap"
                >
                  Hapus
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSearchQueryChange('');
                  setSearchOpen(false);
                }}
                className="h-9 px-3 rounded-md text-xs font-semibold text-[#18181B] hover:bg-[#F3EFE6] cursor-pointer whitespace-nowrap"
              >
                Tutup
              </button>
            </form>
          </div>
        )}
      </header>

      {/* 4. Strip Sorotan Hari Ini (Headline Ticker khas portal berita, hanya di beranda) */}
      {isHome && currentTicker && !searchQuery && (
        <div
          aria-label="Sorotan berita hari ini"
          className="w-full bg-white border-b border-[#E5E0D5]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-9 flex items-center gap-3 text-xs">
            <span className="font-semibold uppercase tracking-widest text-[10px] text-[#9A3412] shrink-0">
              Sorotan
            </span>
            <span aria-hidden="true" className="text-[#D6D0C4] shrink-0">
              |
            </span>
            <a
              href={buildArticlePath(currentTicker.slug)}
              onClick={(e) => {
                e.preventDefault();
                onOpenArticle(currentTicker);
              }}
              className="flex-1 min-w-0 truncate text-[#27272A] hover:text-[#1B4332] font-medium no-underline"
            >
              {currentTicker.title}
            </a>
            {tickerArticles.length > 1 && (
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Sorotan sebelumnya"
                  onClick={() =>
                    setTickerIdx((prev) => (prev - 1 + tickerArticles.length) % tickerArticles.length)
                  }
                  className="w-6 h-6 rounded hover:bg-[#F3EFE6] text-[#52525B] cursor-pointer"
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Sorotan berikutnya"
                  onClick={() => setTickerIdx((prev) => (prev + 1) % tickerArticles.length)}
                  className="w-6 h-6 rounded hover:bg-[#F3EFE6] text-[#52525B] cursor-pointer"
                >
                  ›
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
