import React from 'react';
import { LEGAL_PAGES, type LegalPageSlug } from '../game/legal';
import { NEWS_BRAND_NAME, type NewsTopicDef, type NewsTopicSlug } from '../game/portalLayout';

export interface PublicVisitorStats {
  onlineNow: number;
  todayVisitors: number;
  yesterdayVisitors: number;
  totalVisitors: number;
  dateKey?: string;
  updatedAtMs?: number;
}

interface PortalFooterProps {
  gameTitle: string;
  activeTopics: NewsTopicDef[];
  visitorStats?: PublicVisitorStats | null;
  totalArticleReads?: number;
  onNavigateHome: (topic?: NewsTopicSlug) => void;
  onNavigateLegal: (slug: LegalPageSlug) => void;
  onScrollToLeaderboard: () => void;
  onOpenHelp: () => void;
  onFocusPlay: () => void;
}

const formatCount = (n: number): string =>
  new Intl.NumberFormat('id-ID').format(Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export const PortalFooter: React.FC<PortalFooterProps> = ({
  gameTitle,
  activeTopics,
  visitorStats,
  totalArticleReads = 0,
  onNavigateHome,
  onNavigateLegal,
  onScrollToLeaderboard,
  onOpenHelp,
  onFocusPlay,
}) => {
  const showVisitorMetrics = Boolean(visitorStats) || totalArticleReads > 0;

  return (
    <footer
      className="mt-16 border-t border-[#E5E0D5] bg-[#F3EFE6] text-[#3F3F46]"
      aria-label="Footer portal berita TerMuWo News"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-x-6 gap-y-8">
        {/* Identitas Portal & Kenyamanan Membaca */}
        <div className="col-span-2 sm:col-span-4 lg:col-span-4 flex flex-col gap-3">
          <div className="flex items-baseline gap-1.5">
            <span className="font-serif-editorial font-bold text-xl text-[#18181B]">TerMuWo</span>
            <span className="font-editorial font-bold text-xs uppercase tracking-[0.16em] text-[#9A3412]">
              News
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#52525B] max-w-sm">
            Portal berita nasional yang merangkum kabar pemerintahan dan oposisi, hukum, ekonomi,
            pendidikan, seleksi resmi ASN/CPNS, serta cek fakta secara ringkas dan berimbang.
            Seluruh konten berita dipisahkan tegas dari permainan strategi gratis{' '}
            <strong>{gameTitle}</strong>.
          </p>
          <div className="space-y-1 text-xs text-[#52525B]">
            <p>
              <strong className="text-[#18181B]">Pembaruan:</strong> Harian · WIB (GMT+7) · Bahasa
              Indonesia
            </p>
            <p className="text-[11px] leading-relaxed text-[#71717A]">
              Nyaman dibaca di semua perangkat dengan <strong>Dengarkan Berita</strong>, pengatur
              ukuran teks, penanda progres baca, dan simpan bacaan lokal.
            </p>
          </div>
        </div>

        {/* Rubrik Berita */}
        <nav aria-label="Rubrik berita footer" className="flex flex-col gap-2 lg:col-span-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#18181B] mb-1">
            Rubrik Berita
          </div>
          <button
            type="button"
            onClick={() => onNavigateHome('all')}
            className="text-left text-xs text-[#52525B] hover:text-[#1B4332] cursor-pointer"
          >
            Beranda Berita
          </button>
          {activeTopics.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => onNavigateHome(topic.id)}
              className="text-left text-xs text-[#52525B] hover:text-[#1B4332] cursor-pointer"
            >
              {topic.label}
            </button>
          ))}
        </nav>

        {/* Game TerMuWo (Terpisah dari Berita & Feed) */}
        <nav aria-label="Menu permainan TerMuWo" className="flex flex-col gap-2 lg:col-span-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#1B4332] mb-1">
            Game TerMuWo
          </div>
          <button
            type="button"
            onClick={onFocusPlay}
            className="text-left text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
          >
            Mainkan Game
          </button>
          <button
            type="button"
            onClick={onScrollToLeaderboard}
            className="text-left text-xs text-[#52525B] hover:text-[#1B4332] cursor-pointer"
          >
            Papan Peringkat
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="text-left text-xs text-[#52525B] hover:text-[#1B4332] cursor-pointer"
          >
            Cara Bermain
          </button>
        </nav>

        {/* Indeks Berita & Feed */}
        <nav aria-label="Feed dan indeks berita" className="flex flex-col gap-2 lg:col-span-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#18181B] mb-1">
            Indeks &amp; Feed
          </div>
          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="text-left text-xs text-[#52525B] hover:text-[#1B4332] no-underline"
          >
            RSS Feed Berita ↗
          </a>
          <a
            href="/sitemap-news.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="text-left text-xs text-[#52525B] hover:text-[#1B4332] no-underline"
          >
            Sitemap News ↗
          </a>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="text-left text-xs text-[#52525B] hover:text-[#1B4332] no-underline"
          >
            Sitemap Utama ↗
          </a>
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="text-left text-xs text-[#52525B] hover:text-[#1B4332] no-underline"
          >
            llms.txt (AI Search) ↗
          </a>
        </nav>

        {/* Informasi & Kebijakan */}
        <nav aria-label="Informasi dan kebijakan" className="flex flex-col gap-2 lg:col-span-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#18181B] mb-1">
            Informasi
          </div>
          {LEGAL_PAGES.map((page) => (
            <a
              key={page.slug}
              href={`/${page.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigateLegal(page.slug);
              }}
              className="text-left text-xs text-[#52525B] hover:text-[#1B4332] no-underline"
            >
              {page.navLabel}
            </a>
          ))}
        </nav>
      </div>

      {/* Statistik Pengunjung & Pembaca (Agregat Publik Tanpa Data Pribadi) */}
      {showVisitorMetrics && (
        <div className="border-t border-[#E5E0D5] bg-[#FAF8F4]/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#71717A] shrink-0">
              Statistik Pembaca &amp; Pengunjung
            </span>
            <dl className="grid grid-cols-2 sm:grid-cols-5 gap-x-6 gap-y-2.5">
              <div className="flex flex-col">
                <dt className="text-[11px] text-[#71717A] inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#15803D] inline-block shrink-0"
                  />
                  Sedang Online
                </dt>
                <dd className="text-sm font-bold text-[#18181B] tabular-nums">
                  {formatCount(visitorStats?.onlineNow ?? 0)}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-[11px] text-[#71717A]">Hari Ini</dt>
                <dd className="text-sm font-bold text-[#18181B] tabular-nums">
                  {formatCount(visitorStats?.todayVisitors ?? 0)}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-[11px] text-[#71717A]">Kemarin</dt>
                <dd className="text-sm font-bold text-[#18181B] tabular-nums">
                  {formatCount(visitorStats?.yesterdayVisitors ?? 0)}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-[11px] text-[#71717A]">Total Pengunjung</dt>
                <dd className="text-sm font-bold text-[#18181B] tabular-nums">
                  {formatCount(visitorStats?.totalVisitors ?? 0)}
                </dd>
              </div>
              <div className="flex flex-col col-span-2 sm:col-span-1">
                <dt className="text-[11px] text-[#71717A]">Total Dibaca</dt>
                <dd className="text-sm font-bold text-[#1B4332] tabular-nums">
                  {formatCount(totalArticleReads)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Catatan Editorial & Disclaimer */}
      <div className="border-t border-[#E5E0D5] bg-[#ECE7DC]/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 text-[11px] leading-relaxed text-[#52525B]">
          <strong>Catatan Redaksi:</strong> Seluruh ringkasan berita disusun ulang secara orisinal
          dari laporan publik media nasional terpercaya dan kanal resmi pemerintah. Game{' '}
          <em>{gameTitle}</em> merupakan hiburan satire kreatif yang tidak berafiliasi dengan
          partai politik, tokoh publik, atau lembaga pemerintah mana pun.
        </div>
      </div>

      <div className="border-t border-[#E5E0D5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#71717A]">
          <div>
            © 2026 {NEWS_BRAND_NAME} &amp; {gameTitle}. Hak cipta ringkasan &amp; ilustrasi
            editorial dilindungi.
          </div>
          <button
            type="button"
            onClick={onFocusPlay}
            className="font-semibold text-[#1B4332] hover:underline cursor-pointer"
          >
            Mainkan Game di Atas ↑
          </button>
        </div>
      </div>
    </footer>
  );
};
