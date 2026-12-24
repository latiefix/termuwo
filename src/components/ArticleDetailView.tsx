import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUp, Bookmark, Eye } from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  ARTICLE_CATEGORY_LABEL,
  DEFAULT_ARTICLE_COVER,
  buildArticlePath,
  estimateReadMinutes,
  formatArticleDateIndo,
  formatViewCountCompact,
  formatViewCountIndo,
  getPlainSourceTitle,
  rankPopularArticles,
  sanitizeArticleCoverUrl,
  splitArticleParagraphs,
  type ArticleRecord,
} from '../game/articles';
import type { AppRuntimeConfig } from '../game/config';
import { resolveContextualAdCategory, type NewsTopicSlug } from '../game/portalLayout';
import type { LeaderboardEntry } from '../game/types';
import { EditorialBannerAd, GamePromoBanner, NativeBannerSlot } from './AdSlots';
import { ArticleAudioPlayer } from './ArticleAudioPlayer';
import { ArticleShareBar } from './ArticleShareBar';
import { LeaderboardList } from './Modals';

interface ArticleDetailViewProps {
  article: ArticleRecord;
  allArticles: ArticleRecord[];
  viewCount?: number;
  viewCounts?: Readonly<Record<string, number>>;
  runtimeConfig: AppRuntimeConfig;
  activeMaxWaves: number;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  leaderboardEntries: LeaderboardEntry[];
  highlightGuestId: string;
  currentGuardName: string;
  onOpenArticle: (article: ArticleRecord) => void;
  onNavigateHome: (topic?: NewsTopicSlug) => void;
  onFocusPlay: () => void;
  onScrollToNameInput: () => void;
  onOpenLeaderboard: () => void;
}

type ReaderFontScale = 'sm' | 'md' | 'lg';
const READER_FONT_STORAGE_KEY = 'termuwo_reader_font_scale';
const SAVED_ARTICLES_STORAGE_KEY = 'termuwo_saved_articles';

const READER_BODY_CLASS: Record<ReaderFontScale, string> = {
  sm: 'text-[15.5px] leading-[1.78]',
  md: 'text-[17px] leading-[1.82]',
  lg: 'text-[19px] leading-[1.86]',
};

function readInitialFontScale(): ReaderFontScale {
  if (typeof window === 'undefined') return 'md';
  try {
    const val = window.localStorage.getItem(READER_FONT_STORAGE_KEY);
    if (val === 'sm' || val === 'md' || val === 'lg') return val;
  } catch {
    // Abaikan jika penyimpanan dibatasi
  }
  return 'md';
}

function readSavedSlugs(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_ARTICLES_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export const ArticleDetailView: React.FC<ArticleDetailViewProps> = ({
  article,
  allArticles,
  viewCount = 0,
  viewCounts = {},
  runtimeConfig,
  activeMaxWaves,
  scrollContainerRef,
  leaderboardEntries,
  highlightGuestId,
  currentGuardName,
  onOpenArticle,
  onNavigateHome,
  onFocusPlay,
  onScrollToNameInput,
  onOpenLeaderboard,
}) => {
  const [readProgress, setReadProgress] = useState(0);
  const [coverFailed, setCoverFailed] = useState(false);
  const [fontScale, setFontScale] = useState<ReaderFontScale>(() => readInitialFontScale());
  const [savedSlugs, setSavedSlugs] = useState<string[]>(() => readSavedSlugs());

  const isSaved = savedSlugs.includes(article.slug);

  const handleSetFontScale = (next: ReaderFontScale) => {
    setFontScale(next);
    try {
      window.localStorage.setItem(READER_FONT_STORAGE_KEY, next);
    } catch {
      // Abaikan
    }
  };

  const handleToggleSave = () => {
    setSavedSlugs((prev) => {
      const next = prev.includes(article.slug)
        ? prev.filter((s) => s !== article.slug)
        : [article.slug, ...prev].slice(0, 60);
      try {
        window.localStorage.setItem(SAVED_ARTICLES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Abaikan
      }
      return next;
    });
  };

  const handleScrollTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const shortTitle = runtimeConfig.branding.shortTitle || 'TerMuWo';
  const paragraphs = splitArticleParagraphs(article.body);
  const readMinutes = estimateReadMinutes(article.body);
  const related = allArticles.filter((a) => a.slug !== article.slug).slice(0, 3);
  const popularItems = useMemo(
    () => rankPopularArticles(allArticles, viewCounts, article.slug, 4),
    [allArticles, viewCounts, article.slug]
  );
  const categoryAccent =
    ARTICLE_CATEGORIES.find((c) => c.id === article.category)?.accentClass || 'text-[#9A3412]';
  const plainSourceTitle = getPlainSourceTitle(article);
  const contextualCategory = resolveContextualAdCategory(article);
  const sidebarCategory = contextualCategory === 'ekonomi' ? 'hukum' : 'ekonomi';
  const bottomCategory = contextualCategory === 'cek-fakta' ? 'pendidikan' : 'cek-fakta';
  // Di isi artikel: 1 iklan SmartLink Ads kontekstual + 1 banner ajakan main Game TerMuWo (bila aktif)
  const smartLinkInsertAfterIdx = paragraphs.length >= 2 ? 1 : 0;
  const gamePromoInsertAfterIdx =
    paragraphs.length >= 4
      ? Math.min(paragraphs.length - 2, 2)
      : Math.max(0, paragraphs.length - 1);
  const showGamePromoSeparately = gamePromoInsertAfterIdx !== smartLinkInsertAfterIdx;

  useEffect(() => {
    setCoverFailed(false);
    setReadProgress(0);
  }, [article.slug]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const onScroll = () => {
      const scrollable = Math.max(1, container.scrollHeight - container.clientHeight);
      const pct = Math.min(100, Math.max(0, (container.scrollTop / scrollable) * 100));
      setReadProgress(pct);
    };
    onScroll();
    container.addEventListener('scroll', onScroll, { passive: true });
    return () => container.removeEventListener('scroll', onScroll);
  }, [scrollContainerRef, article.slug]);

  return (
    <div className="relative">
      {/* Progress Bar Membaca Tipis di Tepi Atas Layar */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[3px] z-50 bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-[#E5C158] transition-[width] duration-100"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-6">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs text-[#71717A] mb-6"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome('all');
            }}
            className="hover:text-[#1B4332] no-underline"
          >
            Beranda
          </a>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigateHome('all')}
            className="hover:text-[#1B4332] cursor-pointer"
          >
            {ARTICLE_CATEGORY_LABEL[article.category]}
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-[#3F3F46] truncate max-w-[240px] sm:max-w-sm">
            {article.title}
          </span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Kolom Artikel Utama (8/12) */}
          <article className="lg:col-span-8 min-w-0">
            <header className="mb-6">
              {/* Baris Meta Bersih & Ringkas */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs mb-3">
                <span className={`font-semibold uppercase tracking-widest ${categoryAccent}`}>
                  {ARTICLE_CATEGORY_LABEL[article.category]}
                </span>
                <span aria-hidden="true" className="text-[#A8A29E]">
                  ·
                </span>
                <span className="text-[#71717A]">
                  {formatArticleDateIndo(article.publishedAtMs)}
                </span>
                <span aria-hidden="true" className="text-[#A8A29E]">
                  ·
                </span>
                <span className="text-[#71717A] tabular-nums">{readMinutes} mnt baca</span>
                <span aria-hidden="true" className="text-[#A8A29E]">
                  ·
                </span>
                <span
                  className="inline-flex items-center gap-1 text-[#1B4332] font-medium tabular-nums"
                  title={formatViewCountIndo(viewCount)}
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {formatViewCountIndo(viewCount)}
                </span>
              </div>

              <h1 className="font-serif-editorial font-bold text-3xl sm:text-4xl lg:text-[2.65rem] leading-[1.14] tracking-tight text-[#18181B] [text-wrap:balance]">
                {article.title}
              </h1>

              <p className="mt-4 text-base sm:text-lg text-[#52525B] leading-relaxed max-w-[68ch]">
                {article.summary}
              </p>

              <div className="mt-5 pt-4 border-t border-[#E5E0D5] flex flex-wrap items-center justify-between gap-3 text-xs text-[#71717A]">
                <div>
                  Oleh <strong className="text-[#27272A]">Redaksi {shortTitle}</strong>
                  {article.sourceName ? (
                    <>
                      <span aria-hidden="true" className="mx-1.5 text-[#A8A29E]">
                        ·
                      </span>
                      <span>Rujukan {article.sourceName}</span>
                    </>
                  ) : null}
                </div>
                <ArticleShareBar article={article} siteShortName={shortTitle} compact />
              </div>

              {/* Toolbar Kenyamanan Membaca: Audio + Ukuran Teks + Simpan */}
              <div
                className="mt-4 py-2.5 border-y border-[#E5E0D5] flex flex-wrap items-center justify-between gap-3"
                role="toolbar"
                aria-label="Alat kenyamanan membaca artikel"
              >
                <ArticleAudioPlayer
                  title={article.title}
                  summary={article.summary}
                  paragraphs={paragraphs}
                  articleSlug={article.slug}
                  readMinutes={readMinutes}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="inline-flex items-center rounded-md border border-[#D6D0C4] bg-white overflow-hidden"
                    role="group"
                    aria-label="Ukuran teks artikel"
                  >
                    {(
                      [
                        { id: 'sm', label: 'A-', title: 'Teks lebih kecil' },
                        { id: 'md', label: 'A', title: 'Teks normal' },
                        { id: 'lg', label: 'A+', title: 'Teks lebih besar' },
                      ] as const
                    ).map((opt, idx) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSetFontScale(opt.id)}
                        aria-pressed={fontScale === opt.id}
                        title={opt.title}
                        className={`h-8 px-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                          idx > 0 ? 'border-l border-[#E5E0D5]' : ''
                        } ${
                          fontScale === opt.id
                            ? 'bg-[#18181B] text-white'
                            : 'text-[#52525B] hover:bg-[#F3EFE6]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleSave}
                    aria-pressed={isSaved}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      isSaved
                        ? 'bg-[#EDF5F0] border-[#1B4332] text-[#1B4332]'
                        : 'bg-white border-[#D6D0C4] text-[#52525B] hover:bg-[#F3EFE6]'
                    }`}
                  >
                    <Bookmark
                      className="w-3.5 h-3.5 shrink-0"
                      fill={isSaved ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                    <span>{isSaved ? 'Tersimpan' : 'Simpan'}</span>
                  </button>
                </div>
              </div>
            </header>

            {/* Gambar Sampul Editorial WebP */}
            <figure className="mb-8">
              <div className="w-full aspect-[1200/630] rounded-lg overflow-hidden bg-[#EAE6DC] border border-[#E5E0D5]">
                {!coverFailed ? (
                  <img
                    src={sanitizeArticleCoverUrl(article.coverImageUrl || DEFAULT_ARTICLE_COVER)}
                    alt={article.title}
                    width={1200}
                    height={630}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setCoverFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-center text-sm text-[#52525B]">
                    Ilustrasi editorial {article.title}
                  </div>
                )}
              </div>
              <figcaption className="mt-2 text-xs text-[#71717A] italic">
                Ilustrasi editorial {shortTitle}
              </figcaption>
            </figure>

            {/* Isi Artikel: Ukuran teks dinamis & lebar baca ideal 68ch */}
            <div
              className={`max-w-[68ch] flex flex-col gap-5 text-[#27272A] transition-[font-size] duration-150 ${READER_BODY_CLASS[fontScale]}`}
            >
              {paragraphs.map((para, idx) => (
                <React.Fragment key={idx}>
                  <p className={`whitespace-pre-line ${idx === 0 ? 'article-dropcap' : ''}`}>
                    {para}
                  </p>

                  {/* Iklan Utama #1: Banner SmartLink Ads Berilustrasi & Bergerak sesuai kategori */}
                  {idx === smartLinkInsertAfterIdx && runtimeConfig.ads.enableArticleSmartLink && (
                    <div className="my-2">
                      <EditorialBannerAd
                        variant="in_article"
                        placement="article_primary_smartlink"
                        adCategory={contextualCategory}
                        ads={runtimeConfig.ads}
                      />
                    </div>
                  )}

                  {/* Iklan Utama #2: Banner Ajakan Main Game TerMuWo Bergerak */}
                  {showGamePromoSeparately &&
                    idx === gamePromoInsertAfterIdx &&
                    runtimeConfig.ads.enableArticleGamePromo && (
                      <div className="my-2">
                        <GamePromoBanner
                          placement="article_inline_game"
                          activeMaxWaves={activeMaxWaves}
                          onScrollToNameInput={onScrollToNameInput}
                        />
                      </div>
                    )}
                </React.Fragment>
              ))}

              {/* Fallback jika artikel hanya 1 paragraf agar GamePromoBanner tetap muncul tepat 1 kali */}
              {!showGamePromoSeparately && runtimeConfig.ads.enableArticleGamePromo && (
                <div className="my-2">
                  <GamePromoBanner
                    placement="article_inline_game"
                    activeMaxWaves={activeMaxWaves}
                    onScrollToNameInput={onScrollToNameInput}
                  />
                </div>
              )}
            </div>

            {/* Sumber Berita (Teks Biasa Tanpa Backlink di Akhir Artikel) */}
            {(plainSourceTitle || article.sourceName) && (
              <div className="mt-8 rounded-lg border border-[#E5E0D5] bg-white px-4 py-3.5 text-xs text-[#52525B] flex flex-col gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-[#71717A]">
                  Sumber Berita
                </span>
                <p className="text-sm text-[#18181B] leading-snug">
                  {plainSourceTitle ? (
                    <>
                      &ldquo;{plainSourceTitle}&rdquo;
                      {article.sourceName ? (
                        <span className="text-[#52525B]"> — {article.sourceName}</span>
                      ) : null}
                    </>
                  ) : (
                    <strong>{article.sourceName}</strong>
                  )}
                </p>
              </div>
            )}

            {/* Bar Bagikan Lengkap dengan Gambar */}
            <div className="mt-8">
              <ArticleShareBar article={article} siteShortName={shortTitle} />
            </div>

            {/* Navigasi Nyaman Akhir Artikel */}
            <div className="mt-6 pt-5 border-t border-[#E5E0D5] flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateHome('all');
                }}
                className="inline-flex items-center gap-1.5 text-[#1B4332] hover:underline no-underline"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Kembali ke Beranda Berita
              </a>
              <button
                type="button"
                onClick={handleScrollTop}
                className="inline-flex items-center gap-1.5 text-[#52525B] hover:text-[#18181B] cursor-pointer"
              >
                Kembali ke Atas
                <ArrowUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>

            {/* Baca Juga / Artikel Terkait */}
            {related.length > 0 && (
              <section className="mt-10 pt-8 border-t border-[#E5E0D5]">
                <h2 className="font-serif-editorial font-bold text-2xl text-[#18181B] mb-5">
                  Baca Juga
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {related.map((item) => (
                    <article key={item.slug} className="flex flex-col gap-2.5">
                      <a
                        href={buildArticlePath(item.slug)}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenArticle(item);
                        }}
                        className="block w-full aspect-[1200/630] rounded-md overflow-hidden bg-[#EAE6DC]"
                      >
                        <img
                          src={sanitizeArticleCoverUrl(item.coverImageUrl || DEFAULT_ARTICLE_COVER)}
                          alt={item.title}
                          width={1200}
                          height={630}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                        />
                      </a>
                      <div className="flex flex-wrap items-center gap-1 text-[11px] text-[#71717A]">
                        <span className="font-semibold text-[#9A3412]">
                          {ARTICLE_CATEGORY_LABEL[item.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatArticleDateIndo(item.publishedAtMs)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className="inline-flex items-center gap-0.5 tabular-nums"
                          title={formatViewCountIndo(viewCounts[item.slug] || 0)}
                        >
                          <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                          {formatViewCountCompact(viewCounts[item.slug] || 0)}
                        </span>
                      </div>
                      <h3 className="font-serif-editorial font-bold text-base leading-snug text-[#18181B]">
                        <a
                          href={buildArticlePath(item.slug)}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenArticle(item);
                          }}
                          className="hover:text-[#1B4332] no-underline text-inherit"
                        >
                          {item.title}
                        </a>
                      </h3>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </article>

          {/* Sidebar Editorial + Slot Pendukung Teratur (4/12) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 flex flex-col gap-6">
            {popularItems.length > 0 && (
              <div className="border-t-2 border-[#18181B] pt-4">
                <div className="flex items-baseline justify-between gap-2 mb-4">
                  <h2 className="text-xs font-semibold uppercase tracking-widest text-[#18181B]">
                    Berita Populer
                  </h2>
                  <span className="text-[11px] text-[#71717A]">Paling banyak dibaca</span>
                </div>
                <ol className="flex flex-col divide-y divide-[#E5E0D5]">
                  {popularItems.map(({ article: item, views }, idx) => (
                    <li key={item.slug} className="py-3 first:pt-0 last:pb-0 flex gap-3 items-start">
                      <span className="font-serif-editorial font-bold text-xl tabular-nums leading-none mt-0.5 w-6 shrink-0 text-[#9A3412]">
                        0{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <a
                          href={buildArticlePath(item.slug)}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenArticle(item);
                          }}
                          className="font-serif-editorial font-semibold text-sm leading-snug text-[#18181B] hover:text-[#1B4332] no-underline block"
                        >
                          {item.title}
                        </a>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717A] mt-1">
                          <span className="inline-flex items-center gap-1 font-medium text-[#1B4332] tabular-nums">
                            <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                            {formatViewCountIndo(views)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.sourceName || ARTICLE_CATEGORY_LABEL[item.category]}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* Papan Skor Ringkas */}
            <div className="border-t-2 border-[#1B4332] pt-4">
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-[#1B4332]">
                  Top Penjaga {shortTitle}
                </h2>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="text-[11px] font-semibold text-[#52525B] hover:text-[#1B4332] cursor-pointer"
                >
                  Semua →
                </button>
              </div>
              <LeaderboardList
                entries={leaderboardEntries}
                highlightUid={highlightGuestId}
                highlightName={currentGuardName}
                emptyText="Belum ada skor. Jadi juara #1!"
                maxItems={4}
                showMedals
              />
              <button
                type="button"
                onClick={onFocusPlay}
                className="mt-3 w-full py-2 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Main &amp; Rebut Posisi #1
              </button>
            </div>

            {(runtimeConfig.ads.enableArticleSidebarGame ||
              runtimeConfig.ads.enableArticleSidebarSmartLink) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 items-stretch">
                {runtimeConfig.ads.enableArticleSidebarGame && (
                  <GamePromoBanner
                    compact
                    placement="article_sidebar_game"
                    activeMaxWaves={activeMaxWaves}
                    onScrollToNameInput={onScrollToNameInput}
                  />
                )}

                {runtimeConfig.ads.enableArticleSidebarSmartLink && (
                  <EditorialBannerAd
                    variant="sidebar_rect"
                    placement="article_sidebar_smartlink"
                    adCategory={sidebarCategory}
                    ads={runtimeConfig.ads}
                  />
                )}
              </div>
            )}
          </aside>
        </div>

        {/* Slot Native Banner Adsterra di Bagian Bawah Artikel */}
        {runtimeConfig.ads.enableArticleBottomNative && (
          <div className="mt-10">
            <NativeBannerSlot
              label={runtimeConfig.ads.nativeBannerLabelMenu || 'Rekomendasi Sponsor'}
              adCategory={bottomCategory}
              ads={runtimeConfig.ads}
            />
          </div>
        )}
      </main>
    </div>
  );
};

