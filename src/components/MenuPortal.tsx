import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import {
  fetchPublishedArticleBySlug,
  recordArticleView,
  subscribeArticleViewCounts,
  subscribePublishedArticles,
} from '../firebase';
import {
  ARTICLE_CATEGORIES,
  ARTICLE_CATEGORY_LABEL,
  DEFAULT_ARTICLE_COVER,
  buildArticlePath,
  estimateReadMinutes,
  formatArticleDateIndo,
  formatViewCountCompact,
  formatViewCountIndo,
  parseArticleSlugFromLocation,
  rankPopularArticles,
  sanitizeArticleCoverUrl,
  type ArticleCategory,
  type ArticleRecord,
} from '../game/articles';
import type { AppRuntimeConfig } from '../game/config';
import { sanitizeSafeHttpsUrl } from '../game/config';
import {
  LEGAL_PAGE_MAP,
  buildLegalPagePath,
  parseLegalSlugFromPath,
  type LegalPageSlug,
} from '../game/legal';
import {
  NEWS_BRAND_NAME,
  NEWS_SEO_TITLE,
  filterArticlesByTopicAndQuery,
  getActiveNewsTopics,
  getNewsTopicLabel,
  partitionHomeArticles,
  type NewsTopicSlug,
} from '../game/portalLayout';
import { findSeedArticleBySlug, mergeArticlesWithSeeds } from '../game/seedArticles';
import type { FriendChallenge } from '../game/share';
import type { LeaderboardEntry } from '../game/types';
import {
  EditorialBannerAd,
  GamePromoBanner,
  NativeBannerSlot,
  SmartLinkSponsorButton,
} from './AdSlots';
import { ArticleDetailView } from './ArticleDetailView';
import { ArticleShareBar } from './ArticleShareBar';
import { LegalPageView } from './LegalPageView';
import { LeaderboardList } from './Modals';
import { PWAInstallButton } from './PWAInstallButton';
import { PortalFooter, type PublicVisitorStats } from './PortalFooter';
import { PortalHeader } from './PortalHeader';
import { PrivacyNoticeBanner } from './PrivacyNoticeBanner';

interface MenuPortalProps {
  runtimeConfig: AppRuntimeConfig;
  activeMaxWaves: number;
  clock: { fullLabel: string; compactLabel: string };
  guardInput: string;
  guardValidation: { valid: boolean; name: string; reason?: 'length' | 'forbidden' };
  usernameInputRef: React.RefObject<HTMLInputElement | null>;
  onGuardInputChange: (val: string) => void;
  onStartGame: () => void;
  onOpenLeaderboard: () => void;
  onOpenHelp: () => void;
  incomingChallenge: FriendChallenge | null;
  onDismissChallenge: () => void;
  globalLeaderboard: LeaderboardEntry[];
  recentGlobalLeaderboard: LeaderboardEntry[];
  localLeaderboard: LeaderboardEntry[];
  leaderboardCloudError: string;
  highlightGuestId: string;
  currentGuardName: string;
}

export const MenuPortal: React.FC<MenuPortalProps> = ({
  runtimeConfig,
  activeMaxWaves,
  clock,
  guardInput,
  guardValidation,
  usernameInputRef,
  onGuardInputChange,
  onStartGame,
  onOpenLeaderboard,
  onOpenHelp,
  incomingChallenge,
  onDismissChallenge,
  globalLeaderboard,
  recentGlobalLeaderboard,
  localLeaderboard,
  leaderboardCloudError,
  highlightGuestId,
  currentGuardName,
}) => {
  const [boardSort, setBoardSort] = useState<'top' | 'recent'>('top');
  const [cloudArticles, setCloudArticles] = useState<ArticleRecord[]>([]);
  const [autoArticles, setAutoArticles] = useState<ArticleRecord[]>([]);
  const [articlesLoaded, setArticlesLoaded] = useState(false);
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});
  const [visitorStats, setVisitorStats] = useState<PublicVisitorStats | null>(null);
  const [topicFilter, setTopicFilter] = useState<NewsTopicSlug>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeArticleSlug, setActiveArticleSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseArticleSlugFromLocation(window.location.pathname, window.location.search);
  });
  const [activeArticleData, setActiveArticleData] = useState<ArticleRecord | null>(() => {
    if (typeof window === 'undefined') return null;
    const slug = parseArticleSlugFromLocation(window.location.pathname, window.location.search);
    return slug ? findSeedArticleBySlug(slug) : null;
  });
  const [activeLegalSlug, setActiveLegalSlug] = useState<LegalPageSlug | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseLegalSlugFromPath(window.location.pathname);
  });
  const [articleLoading, setArticleLoading] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const gameTitle = runtimeConfig.branding.gameTitle || 'TerMuWo: Termul vs. Terwo';
  const shortTitle = runtimeConfig.branding.shortTitle || 'TerMuWo';
  const hasCloud = globalLeaderboard.length > 0;
  const topList = hasCloud ? globalLeaderboard : localLeaderboard;
  const recentList =
    recentGlobalLeaderboard.length > 0
      ? recentGlobalLeaderboard
      : [...topList].sort(
          (a, b) => (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0)
        );
  const visiblePreview = boardSort === 'recent' ? recentList : topList;
  const champion = topList[0] || null;

  // Gabungkan artikel kurasi bawaan, hasil auto-update server, dan Cloud Firestore (Firestore prioritas tertinggi)
  const articles = useMemo(
    () => mergeArticlesWithSeeds([...autoArticles, ...cloudArticles]),
    [autoArticles, cloudArticles]
  );

  // Langganan artikel terbit dari Firestore
  useEffect(() => {
    const unsub = subscribePublishedArticles(
      (list) => {
        setCloudArticles(list);
        setArticlesLoaded(true);
      },
      () => {
        setCloudArticles([]);
        setArticlesLoaded(true);
      },
      30
    );
    return () => unsub();
  }, []);

  // Muat berita auto-update terbaru dari server (tiap 5 menit & saat tab aktif kembali)
  useEffect(() => {
    let active = true;
    const loadAutoNews = async () => {
      try {
        const resp = await fetch('/api/auto-news', { cache: 'no-store' });
        if (!resp.ok) return;
        const json = (await resp.json()) as { articles?: ArticleRecord[] };
        if (active && Array.isArray(json.articles)) {
          setAutoArticles(json.articles.filter((a) => a && a.status === 'published'));
        }
      } catch {
        // Non-fatal: portal tetap menampilkan seed + Firestore
      }
    };
    void loadAutoNews();
    const timer = window.setInterval(() => void loadAutoNews(), 5 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadAutoNews();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Langganan jumlah pembaca artikel real-time dari Firestore (/article_views)
  useEffect(() => {
    const unsub = subscribeArticleViewCounts(
      (counts) => {
        setViewCounts(counts);
      },
      () => {
        // Non-fatal: tampilan tetap jalan dengan hitungan terakhir yang tersedia
      },
      100
    );
    return () => unsub();
  }, []);

  // Muat statistik pengunjung agregat publik (hanya angka total tanpa data pribadi)
  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      try {
        const resp = await fetch('/api/stats/public', { cache: 'no-store' });
        if (!resp.ok) return;
        const data = (await resp.json()) as Partial<PublicVisitorStats>;
        if (active && typeof data.totalVisitors === 'number') {
          setVisitorStats({
            onlineNow: Number(data.onlineNow || 0),
            todayVisitors: Number(data.todayVisitors || 0),
            yesterdayVisitors: Number(data.yesterdayVisitors || 0),
            totalVisitors: Number(data.totalVisitors || 0),
            dateKey: typeof data.dateKey === 'string' ? data.dateKey : undefined,
            updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : undefined,
          });
        }
      } catch {
        // Non-fatal
      }
    };
    void loadStats();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadStats();
    }, 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadStats();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Catat 1x pembacaan per sesi tab ketika pengunjung membuka halaman artikel
  useEffect(() => {
    const slug = activeArticleData?.slug;
    if (!slug) return;
    let cancelled = false;
    void recordArticleView(slug).then((updated) => {
      if (cancelled || typeof updated !== 'number') return;
      setViewCounts((prev) => ({
        ...prev,
        [slug]: Math.max(prev[slug] || 0, updated),
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [activeArticleData?.slug]);

  // Sinkronisasi URL browser (popstate) & migrasi tautan lama /?artikel=<slug> → /berita/<slug>
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromLocation = () => {
      const slug = parseArticleSlugFromLocation(window.location.pathname, window.location.search);
      const legal = slug ? null : parseLegalSlugFromPath(window.location.pathname);
      setActiveArticleSlug(slug);
      setActiveLegalSlug(legal);
      if (slug && window.location.search.includes('artikel=')) {
        window.history.replaceState({}, '', buildArticlePath(slug));
      }
    };
    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

  // Ambil detail artikel dari daftar lokal/seed atau Cloud Firestore saat URL /berita/<slug> aktif
  useEffect(() => {
    if (!activeArticleSlug) {
      setActiveArticleData(null);
      setArticleLoading(false);
      return;
    }
    const localMatch =
      articles.find((a) => a.slug === activeArticleSlug) ||
      findSeedArticleBySlug(activeArticleSlug);
    if (localMatch) {
      setActiveArticleData(localMatch);
      setArticleLoading(false);
      return;
    }
    let cancelled = false;
    setArticleLoading(true);
    void (async () => {
      const foundCloud = await fetchPublishedArticleBySlug(activeArticleSlug);
      if (cancelled) return;
      if (foundCloud) {
        setActiveArticleData(foundCloud);
        setArticleLoading(false);
        return;
      }
      try {
        const resp = await fetch(`/api/auto-news/${encodeURIComponent(activeArticleSlug)}`);
        if (!cancelled && resp.ok) {
          const json = (await resp.json()) as { article?: ArticleRecord };
          if (json.article && json.article.status === 'published') {
            setActiveArticleData(json.article);
            setArticleLoading(false);
            return;
          }
        }
      } catch {
        // Abaikan jika server sedang sibuk
      }
      if (!cancelled) {
        setActiveArticleData(null);
        setArticleLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeArticleSlug, articles]);

  // Sinkronkan judul tab browser agar SEO & tab rapi
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeArticleData) {
      document.title = `${activeArticleData.title} | ${NEWS_BRAND_NAME}`;
    } else if (activeLegalSlug) {
      document.title = `${LEGAL_PAGE_MAP[activeLegalSlug].title} | ${NEWS_BRAND_NAME}`;
    } else {
      document.title = NEWS_SEO_TITLE;
    }
  }, [activeArticleData, activeLegalSlug]);

  const scrollTopInstant = useCallback(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateHome = useCallback(
    (nextTopic?: NewsTopicSlug) => {
      if (nextTopic) {
        setTopicFilter(nextTopic);
      }
      setActiveArticleSlug(null);
      setActiveArticleData(null);
      setActiveLegalSlug(null);
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
      }
      window.setTimeout(() => {
        if (nextTopic && nextTopic !== 'all') {
          const el = document.getElementById('daftar-berita');
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          scrollTopInstant();
        }
      }, 30);
    },
    [scrollTopInstant]
  );

  const openArticlePage = useCallback(
    (article: ArticleRecord) => {
      setActiveLegalSlug(null);
      setActiveArticleSlug(article.slug);
      setActiveArticleData(article);
      if (typeof window !== 'undefined') {
        const targetPath = buildArticlePath(article.slug);
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
      }
      scrollTopInstant();
    },
    [scrollTopInstant]
  );

  const navigateLegalPage = useCallback(
    (slug: LegalPageSlug) => {
      setActiveArticleSlug(null);
      setActiveArticleData(null);
      setActiveLegalSlug(slug);
      if (typeof window !== 'undefined') {
        const targetPath = buildLegalPagePath(slug);
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
      }
      scrollTopInstant();
    },
    [scrollTopInstant]
  );

  const scrollToLeaderboard = useCallback(() => {
    if (activeArticleSlug || activeLegalSlug) {
      navigateHome('all');
      window.setTimeout(() => {
        document.getElementById('peringkat')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
      return;
    }
    document.getElementById('peringkat')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [activeArticleSlug, activeLegalSlug, navigateHome]);

  const handleFocusPlay = useCallback(() => {
    if (activeArticleSlug || activeLegalSlug) {
      setActiveArticleSlug(null);
      setActiveArticleData(null);
      setActiveLegalSlug(null);
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/');
      }
    }
    window.setTimeout(() => {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      window.setTimeout(() => {
        if (guardValidation.valid) {
          onStartGame();
        } else {
          usernameInputRef.current?.focus();
        }
      }, 180);
    }, 40);
  }, [activeArticleSlug, activeLegalSlug, guardValidation.valid, onStartGame, usernameInputRef]);

  // Selalu gulir halus ke header Game TerMuWo dan fokuskan kursor ke input "Nama penjaga"
  const handleScrollToNameInput = useCallback(() => {
    if (activeArticleSlug || activeLegalSlug) {
      setActiveArticleSlug(null);
      setActiveArticleData(null);
      setActiveLegalSlug(null);
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/');
      }
    }
    window.setTimeout(() => {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      window.setTimeout(() => {
        const input =
          usernameInputRef.current ||
          (typeof document !== 'undefined'
            ? (document.getElementById('username-input') as HTMLInputElement | null)
            : null);
        input?.focus({ preventScroll: true });
        input?.select?.();
      }, 360);
    }, 50);
  }, [activeArticleSlug, activeLegalSlug, usernameInputRef]);

  const activeTopics = useMemo(() => getActiveNewsTopics(articles), [articles]);

  useEffect(() => {
    if (topicFilter !== 'all' && !activeTopics.some((t) => t.id === topicFilter)) {
      setTopicFilter('all');
    }
  }, [activeTopics, topicFilter]);

  const filteredArticles = useMemo(
    () => filterArticlesByTopicAndQuery(articles, topicFilter, searchQuery),
    [articles, topicFilter, searchQuery]
  );

  const tickerArticles = useMemo(() => articles.slice(0, 5), [articles]);

  const { lead: leadArticle } = useMemo(
    () => partitionHomeArticles(filteredArticles),
    [filteredArticles]
  );
  const popularSidebarItems = useMemo(
    () => rankPopularArticles(articles, viewCounts, undefined, 4),
    [articles, viewCounts]
  );
  const totalArticleReads = useMemo(
    () =>
      Object.values(viewCounts).reduce(
        (sum, n) => sum + (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0),
        0
      ),
    [viewCounts]
  );
  // Pastikan semua artikel selain Lead tampil tanpa ada yang tersembunyi karena sidebar kini khusus Berita Populer
  const nonLeadArticles = useMemo(
    () => filteredArticles.filter((a) => !leadArticle || a.slug !== leadArticle.slug),
    [filteredArticles, leadArticle]
  );
  // Isi ruang bawah berita utama dengan 2 artikel unik agar tinggi kolom kiri & kanan seimbang
  const subLeadArticles = useMemo(
    () => (nonLeadArticles.length >= 2 ? nonLeadArticles.slice(0, 2) : []),
    [nonLeadArticles]
  );
  const restGridArticles = useMemo(
    () => (nonLeadArticles.length >= 2 ? nonLeadArticles.slice(2) : nonLeadArticles),
    [nonLeadArticles]
  );
  const restGridColClass =
    restGridArticles.length % 3 === 0
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2';
  const isHomeView = !activeArticleSlug && !activeLegalSlug;

  const getCategoryColor = (cat: ArticleCategory): string =>
    ARTICLE_CATEGORIES.find((c) => c.id === cat)?.accentClass || 'text-[#9A3412]';

  return (
    <div
      id="overlay-screen"
      ref={scrollContainerRef}
      className="fixed inset-0 z-30 bg-[#FAF8F4] text-[#18181B] overflow-y-auto overflow-x-hidden cozy-scroll font-editorial select-text"
    >
      <PortalHeader
        runtimeConfig={runtimeConfig}
        activeMaxWaves={activeMaxWaves}
        isHome={isHomeView}
        activeTopics={activeTopics}
        activeTopic={topicFilter}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        tickerArticles={tickerArticles}
        onOpenArticle={openArticlePage}
        guardInput={guardInput}
        guardValidation={guardValidation}
        usernameInputRef={usernameInputRef}
        incomingChallenge={incomingChallenge}
        onDismissChallenge={onDismissChallenge}
        onGuardInputChange={onGuardInputChange}
        onStartGame={onStartGame}
        onNavigateHome={navigateHome}
        onNavigateLegal={navigateLegalPage}
        onScrollToLeaderboard={scrollToLeaderboard}
        onFocusPlay={handleScrollToNameInput}
      />

      {/* HALAMAN ARTIKEL PENUH (/berita/<slug>) — Bukan Pop-Up */}
      {activeArticleSlug ? (
        articleLoading ? (
          <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-[#71717A]">
            Memuat artikel berita...
          </main>
        ) : activeArticleData ? (
          <ArticleDetailView
            article={activeArticleData}
            allArticles={articles}
            viewCount={viewCounts[activeArticleData.slug] || 0}
            viewCounts={viewCounts}
            runtimeConfig={runtimeConfig}
            activeMaxWaves={activeMaxWaves}
            scrollContainerRef={scrollContainerRef}
            leaderboardEntries={topList}
            highlightGuestId={highlightGuestId}
            currentGuardName={currentGuardName}
            onOpenArticle={openArticlePage}
            onNavigateHome={navigateHome}
            onFocusPlay={handleFocusPlay}
            onScrollToNameInput={handleScrollToNameInput}
            onOpenLeaderboard={onOpenLeaderboard}
          />
        ) : (
          <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center flex flex-col items-center gap-4">
            <h1 className="font-serif-editorial font-bold text-3xl text-[#18181B]">
              Artikel Tidak Ditemukan
            </h1>
            <p className="text-sm text-[#52525B] max-w-md">
              Tautan berita yang Anda buka mungkin telah dipindahkan atau masih berupa draft.
            </p>
            <button
              type="button"
              onClick={() => navigateHome('all')}
              className="px-5 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-semibold cursor-pointer"
            >
              Kembali ke Beranda Berita
            </button>
          </main>
        )
      ) : activeLegalSlug ? (
        /* HALAMAN RESMI / LEGAL (Tentang, Privasi, Disclaimer, dll.) */
        <LegalPageView
          page={LEGAL_PAGE_MAP[activeLegalSlug]}
          runtimeConfig={runtimeConfig}
          activeMaxWaves={activeMaxWaves}
          onNavigateLegal={navigateLegalPage}
          onNavigateHome={() => navigateHome('all')}
          onScrollToNameInput={handleScrollToNameInput}
        />
      ) : (
        /* BERANDA PORTAL BERITA (Layout Broadsheet Modern) */
        <main id="top" className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-6">
          {/* Slot Iklan Banner Utama (Kartun Editorial Politik) */}
          {runtimeConfig.ads.enableHomeTopBanner && (
            <div className="mb-6">
              <EditorialBannerAd
                variant="leaderboard"
                placement="home_top_leaderboard"
                adCategory={
                  topicFilter === 'all'
                    ? 'politik'
                    : topicFilter === 'asn-seleksi'
                    ? 'pendidikan'
                    : topicFilter
                }
                ads={runtimeConfig.ads}
              />
            </div>
          )}

          {/* Masthead Tanggal & Judul Bagian (tanpa menu dobel — navigasi hanya di sticky top bar) */}
          <div
            id="daftar-berita"
            className="flex flex-wrap items-end justify-between gap-3 pb-3.5 border-b border-[#18181B] scroll-mt-20"
          >
            <div>
              <div className="text-xs text-[#71717A] mb-1 tabular-nums">{clock.fullLabel}</div>
              <h1 className="font-serif-editorial font-bold text-2xl sm:text-3xl text-[#18181B] leading-tight">
                {searchQuery.trim()
                  ? `Hasil Pencarian: "${searchQuery.trim()}"`
                  : topicFilter !== 'all'
                  ? `Rubrik ${getNewsTopicLabel(topicFilter)}`
                  : 'Berita & Sorotan Terkini'}
              </h1>
            </div>

            {(topicFilter !== 'all' || searchQuery.trim()) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTopicFilter('all');
                }}
                className="text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer whitespace-nowrap"
              >
                ← Semua Berita
              </button>
            )}
          </div>

          {/* 3-Tier Editorial Front Page */}
          {!articlesLoaded && articles.length === 0 ? (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-56 bg-[#EFEBE3] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filteredArticles.length === 0 ? (
            <div className="mt-8 bg-white border border-[#E5E0D5] rounded-lg p-8 text-center flex flex-col items-center gap-3">
              <div className="font-serif-editorial font-bold text-xl text-[#18181B]">
                {searchQuery.trim()
                  ? `Tidak ada berita untuk kata kunci "${searchQuery.trim()}"`
                  : `Belum ada artikel di rubrik ${getNewsTopicLabel(topicFilter)}`}
              </div>
              <p className="text-sm text-[#52525B] max-w-md">
                Pilih tab Semua untuk melihat rangkuman berita terbaru atau mulai bermain game di
                banner atas.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTopicFilter('all');
                }}
                className="px-4 py-2 rounded-md bg-[#18181B] text-white text-xs font-semibold cursor-pointer"
              >
                Lihat Semua Berita
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Berita Utama + 2 Sorotan Pendamping (8/12) agar seimbang dengan sidebar kanan */}
              {leadArticle && (
                <div className="lg:col-span-8 flex flex-col gap-6">
                  <article className="flex flex-col gap-4">
                    <a
                      href={buildArticlePath(leadArticle.slug)}
                      onClick={(e) => {
                        e.preventDefault();
                        openArticlePage(leadArticle);
                      }}
                      className="block w-full aspect-[1200/630] rounded-lg overflow-hidden bg-[#EAE6DC] border border-[#E5E0D5]"
                    >
                      <img
                        src={sanitizeArticleCoverUrl(
                          leadArticle.coverImageUrl || DEFAULT_ARTICLE_COVER
                        )}
                        alt={leadArticle.title}
                        width={1200}
                        height={630}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover hover:scale-[1.015] transition-transform duration-300"
                      />
                    </a>

                    <div className="flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-semibold uppercase tracking-widest ${getCategoryColor(
                            leadArticle.category
                          )}`}
                        >
                          {ARTICLE_CATEGORY_LABEL[leadArticle.category]}
                        </span>
                        <span aria-hidden="true" className="text-[#A8A29E]">
                          ·
                        </span>
                        <span className="text-[#71717A]">
                          {formatArticleDateIndo(leadArticle.publishedAtMs)}
                        </span>
                        <span aria-hidden="true" className="text-[#A8A29E]">
                          ·
                        </span>
                        <span className="text-[#71717A] tabular-nums">
                          {estimateReadMinutes(leadArticle.body)} mnt baca
                        </span>
                        <span aria-hidden="true" className="text-[#A8A29E]">
                          ·
                        </span>
                        <span
                          className="inline-flex items-center gap-1 text-[#71717A] tabular-nums"
                          title={formatViewCountIndo(viewCounts[leadArticle.slug] || 0)}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {formatViewCountIndo(viewCounts[leadArticle.slug] || 0)}
                        </span>
                        {leadArticle.sourceName && (
                          <>
                            <span aria-hidden="true" className="text-[#A8A29E]">
                              ·
                            </span>
                            <span className="text-[#52525B] font-medium">
                              {leadArticle.sourceName}
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="font-serif-editorial font-bold text-2xl sm:text-4xl leading-[1.15] text-[#18181B] [text-wrap:balance]">
                        <a
                          href={buildArticlePath(leadArticle.slug)}
                          onClick={(e) => {
                            e.preventDefault();
                            openArticlePage(leadArticle);
                          }}
                          className="hover:text-[#1B4332] transition-colors no-underline text-inherit"
                        >
                          {leadArticle.title}
                        </a>
                      </h2>

                      <p className="text-sm sm:text-base text-[#52525B] leading-relaxed max-w-2xl">
                        {leadArticle.summary}
                      </p>

                      <div className="pt-3 border-t border-[#E5E0D5] flex flex-wrap items-center justify-between gap-3">
                        <a
                          href={buildArticlePath(leadArticle.slug)}
                          onClick={(e) => {
                            e.preventDefault();
                            openArticlePage(leadArticle);
                          }}
                          className="text-sm font-semibold text-[#1B4332] hover:underline no-underline whitespace-nowrap"
                        >
                          Baca selengkapnya →
                        </a>
                        <ArticleShareBar
                          article={leadArticle}
                          siteShortName={shortTitle}
                          compact
                        />
                      </div>
                    </div>
                  </article>

                  {subLeadArticles.length > 0 && (
                    <div className="pt-5 border-t border-[#E5E0D5] grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
                      {subLeadArticles.map((item) => (
                        <article
                          key={item.slug}
                          className="bg-white border border-[#E5E0D5] rounded-lg overflow-hidden flex flex-col"
                        >
                          <a
                            href={buildArticlePath(item.slug)}
                            onClick={(e) => {
                              e.preventDefault();
                              openArticlePage(item);
                            }}
                            className="block w-full aspect-[1200/630] bg-[#EAE6DC] overflow-hidden"
                          >
                            <img
                              src={sanitizeArticleCoverUrl(
                                item.coverImageUrl || DEFAULT_ARTICLE_COVER
                              )}
                              alt={item.title}
                              width={1200}
                              height={630}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                            />
                          </a>
                          <div className="p-4 flex-1 flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717A]">
                              <span
                                className={`font-semibold uppercase tracking-wider ${getCategoryColor(
                                  item.category
                                )}`}
                              >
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
                              {item.sourceName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{item.sourceName}</span>
                                </>
                              )}
                            </div>
                            <h3 className="font-serif-editorial font-bold text-lg leading-snug text-[#18181B]">
                              <a
                                href={buildArticlePath(item.slug)}
                                onClick={(e) => {
                                  e.preventDefault();
                                  openArticlePage(item);
                                }}
                                className="hover:text-[#1B4332] no-underline text-inherit"
                              >
                                {item.title}
                              </a>
                            </h3>
                            <p className="text-xs text-[#52525B] leading-relaxed line-clamp-2">
                              {item.summary}
                            </p>
                            <div className="mt-auto pt-2 flex items-center justify-between gap-2 text-xs">
                              <a
                                href={buildArticlePath(item.slug)}
                                onClick={(e) => {
                                  e.preventDefault();
                                  openArticlePage(item);
                                }}
                                className="font-semibold text-[#1B4332] hover:underline no-underline"
                              >
                                Baca selengkapnya →
                              </a>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}

                  <div className="rounded-lg border border-[#E5E0D5] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11.5px] text-[#52525B] leading-snug">
                      {runtimeConfig.branding.cloudBannerNote}
                    </span>
                    <PWAInstallButton compact showFallbackGuide />
                  </div>
                </div>
              )}

              {/* Kolom Kanan: Langsung Berita Populer (4/12) agar tidak dobel dengan Berita & Sorotan Terkini */}
              <aside className="lg:col-span-4 flex flex-col gap-5">
                {popularSidebarItems.length > 0 ? (
                  <div className="border-t-2 border-[#18181B] pt-3.5">
                    <div className="flex items-baseline justify-between gap-2 mb-3.5">
                      <h2 className="text-xs font-semibold uppercase tracking-widest text-[#18181B]">
                        Berita Populer
                      </h2>
                      <span className="text-[11px] text-[#71717A]">Paling banyak dibaca</span>
                    </div>

                    <ol className="flex flex-col divide-y divide-[#E5E0D5]">
                      {popularSidebarItems.map(({ article: item, views }, idx) => (
                        <li
                          key={item.slug}
                          className="py-3.5 first:pt-0 last:pb-0 flex gap-3 items-start"
                        >
                          <span className="font-serif-editorial font-bold text-xl text-[#9A3412] tabular-nums leading-none mt-0.5 w-6 shrink-0">
                            0{idx + 1}
                          </span>
                          <div className="min-w-0 flex flex-col gap-1">
                            <h3 className="font-serif-editorial font-bold text-[15px] leading-snug text-[#18181B] line-clamp-2">
                              <a
                                href={buildArticlePath(item.slug)}
                                onClick={(e) => {
                                  e.preventDefault();
                                  openArticlePage(item);
                                }}
                                className="hover:text-[#1B4332] no-underline text-inherit"
                              >
                                {item.title}
                              </a>
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717A]">
                              <span className={`font-semibold ${getCategoryColor(item.category)}`}>
                                {ARTICLE_CATEGORY_LABEL[item.category]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-[#1B4332] tabular-nums">
                                <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                                {formatViewCountIndo(views)}
                              </span>
                              {item.sourceName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{item.sourceName}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : (
                  <div className="border-t-2 border-[#18181B] pt-3.5 flex flex-col gap-2.5">
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-[#18181B]">
                      Redaksi &amp; Standar Berita
                    </h2>
                    <p className="text-xs text-[#52525B] leading-relaxed">
                      Setiap artikel diringkas secara berimbang dengan mencantumkan nama media dan
                      judul berita asli di bagian akhir artikel, dilengkapi cek fakta serta
                      pemisahan tegas dari konten hiburan game satire.
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold pt-1">
                      <a
                        href="/pedoman-media-siber"
                        onClick={(e) => {
                          e.preventDefault();
                          navigateLegalPage('pedoman-media-siber');
                        }}
                        className="text-[#1B4332] hover:underline no-underline"
                      >
                        Pedoman Media →
                      </a>
                      <a
                        href="/tentang"
                        onClick={(e) => {
                          e.preventDefault();
                          navigateLegalPage('tentang');
                        }}
                        className="text-[#52525B] hover:text-[#18181B] no-underline"
                      >
                        Tentang Kami
                      </a>
                      <a
                        href="/rss.xml"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#9A3412] hover:underline no-underline"
                      >
                        RSS ↗
                      </a>
                    </div>
                  </div>
                )}

                {(runtimeConfig.ads.enableHomeSidebarGame ||
                  runtimeConfig.ads.enableHomeSidebarSmartLink) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 items-stretch">
                    {runtimeConfig.ads.enableHomeSidebarGame && (
                      <GamePromoBanner
                        compact
                        placement="home_sidebar_game"
                        activeMaxWaves={activeMaxWaves}
                        onScrollToNameInput={handleScrollToNameInput}
                      />
                    )}

                    {runtimeConfig.ads.enableHomeSidebarSmartLink && (
                      <EditorialBannerAd
                        variant="sidebar_rect"
                        placement="home_sidebar_rect"
                        adCategory={
                          topicFilter !== 'all' && topicFilter !== 'politik' ? 'hukum' : 'ekonomi'
                        }
                        ads={runtimeConfig.ads}
                      />
                    )}
                  </div>
                )}
              </aside>
            </div>
          )}

          {/* Slot Banner Tengah Berilustrasi (Gaya Berbeda: Komik Digital / Topik Aktif) */}
          {filteredArticles.length > 0 && runtimeConfig.ads.enableHomeMidBanner && (
            <div className="mt-10">
              <EditorialBannerAd
                variant="billboard"
                placement="home_mid_billboard"
                adCategory={topicFilter !== 'all' && topicFilter !== 'politik' ? 'ekonomi' : 'digital'}
                ads={runtimeConfig.ads}
              />
            </div>
          )}

          {/* Grid Artikel Unik (Dijamin Tidak Mengulang Lead, Sub-Lead, atau Sidebar) */}
          {restGridArticles.length > 0 && (
            <section className="mt-12 pt-8 border-t border-[#E5E0D5]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
                <div>
                  <h2 className="font-serif-editorial font-bold text-2xl text-[#18181B]">
                    Kabar Pemerintahan &amp; Kebijakan
                  </h2>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Politik, hukum &amp; KPK, ekonomi, pendidikan, seleksi ASN, serta cek fakta
                  </p>
                </div>
                <span className="text-xs text-[#71717A] tabular-nums">
                  {filteredArticles.length} artikel tayang
                </span>
              </div>

              <div className={`grid ${restGridColClass} gap-6`}>
                {restGridArticles.map((item) => (
                  <article
                    key={item.slug}
                    className="bg-white border border-[#E5E0D5] rounded-lg overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <a
                        href={buildArticlePath(item.slug)}
                        onClick={(e) => {
                          e.preventDefault();
                          openArticlePage(item);
                        }}
                        className="block w-full aspect-[1200/630] bg-[#EAE6DC] overflow-hidden"
                      >
                        <img
                          src={sanitizeArticleCoverUrl(
                            item.coverImageUrl || DEFAULT_ARTICLE_COVER
                          )}
                          alt={item.title}
                          width={1200}
                          height={630}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                        />
                      </a>
                      <div className="p-4 flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717A]">
                          <span
                            className={`font-semibold uppercase tracking-wider ${getCategoryColor(
                              item.category
                            )}`}
                          >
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
                          {item.sourceName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.sourceName}</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-serif-editorial font-bold text-lg leading-snug text-[#18181B]">
                          <a
                            href={buildArticlePath(item.slug)}
                            onClick={(e) => {
                              e.preventDefault();
                              openArticlePage(item);
                            }}
                            className="hover:text-[#1B4332] no-underline text-inherit"
                          >
                            {item.title}
                          </a>
                        </h3>
                        <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed line-clamp-3">
                          {item.summary}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-[#F0ECE2] flex flex-wrap items-center justify-between gap-2">
                      <a
                        href={buildArticlePath(item.slug)}
                        onClick={(e) => {
                          e.preventDefault();
                          openArticlePage(item);
                        }}
                        className="text-xs font-semibold text-[#1B4332] hover:underline no-underline"
                      >
                        Baca →
                      </a>
                      <ArticleShareBar article={item} siteShortName={shortTitle} compact />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Strip Standar Editorial & Langganan Feed */}
          <div className="mt-10 rounded-lg border border-[#E5E0D5] bg-white px-4 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <span className="font-semibold uppercase tracking-widest text-[10px] text-[#1B4332]">
                Redaksi &amp; Standar Berita
              </span>
              <p className="text-[#52525B] mt-1 leading-relaxed">
                Dirangkum secara berimbang dengan mencantumkan nama media dan judul berita asli di
                akhir artikel, terpisah tegas dari hiburan game satire.
              </p>
            </div>
            <div className="flex items-center gap-4 font-semibold whitespace-nowrap shrink-0">
              <a
                href="/pedoman-media-siber"
                onClick={(e) => {
                  e.preventDefault();
                  navigateLegalPage('pedoman-media-siber');
                }}
                className="text-[#1B4332] hover:underline no-underline"
              >
                Pedoman Media
              </a>
              <a
                href="/rss.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#9A3412] hover:underline no-underline"
              >
                RSS ↗
              </a>
            </div>
          </div>

          {/* Papan Peringkat Game & Ajakan Bermain */}
          <section id="peringkat" className="mt-12 pt-8 border-t border-[#E5E0D5] scroll-mt-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8 bg-white border border-[#E5E0D5] rounded-lg p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-serif-editorial font-bold text-2xl text-[#18181B]">
                      Papan Peringkat {shortTitle}
                    </h2>
                    <p className="text-xs text-[#71717A] mt-0.5 tabular-nums">
                      {hasCloud
                        ? `${topList.length} penjaga kebun tercatat secara online`
                        : 'Catatan skor lokal perangkat ini'}
                    </p>
                  </div>

                  <div className="inline-flex p-1 bg-[#F3EFE6] rounded-md">
                    <button
                      type="button"
                      onClick={() => setBoardSort('top')}
                      className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                        boardSort === 'top' ? 'bg-white text-[#18181B] shadow-2xs' : 'text-[#52525B]'
                      }`}
                    >
                      Terbaik
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoardSort('recent')}
                      className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                        boardSort === 'recent'
                          ? 'bg-white text-[#18181B] shadow-2xs'
                          : 'text-[#52525B]'
                      }`}
                    >
                      Terbaru
                    </button>
                  </div>
                </div>

                {leaderboardCloudError && (
                  <div className="mb-3 rounded border border-[#E5B8B4] bg-[#FDF1F0] px-3 py-2 text-xs text-[#9A332B]">
                    Sinkronisasi Cloud terganggu ({leaderboardCloudError}).
                  </div>
                )}

                <LeaderboardList
                  entries={visiblePreview}
                  highlightUid={highlightGuestId}
                  highlightName={currentGuardName}
                  emptyText="Belum ada skor tercatat. Main sekarang untuk menjadi juara #1!"
                  maxItems={6}
                  showMedals={boardSort === 'top'}
                />

                <div className="mt-4 pt-3 border-t border-[#F0ECE2] flex justify-between items-center text-xs">
                  <button
                    type="button"
                    onClick={onOpenLeaderboard}
                    className="font-semibold text-[#1B4332] hover:underline cursor-pointer"
                  >
                    Lihat daftar lengkap →
                  </button>
                  <button
                    type="button"
                    onClick={onOpenHelp}
                    className="text-[#52525B] hover:text-[#18181B] cursor-pointer"
                  >
                    Panduan Bermain
                  </button>
                </div>
              </div>

              <aside className="lg:col-span-4 flex flex-col gap-4">
                <div className="bg-[#163020] text-white rounded-lg p-6 flex flex-col gap-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-[#FDE08B]">
                    Juara Bertahan
                  </div>
                  <div className="font-serif-editorial font-bold text-2xl leading-snug">
                    {champion ? champion.guardName : 'Kursi #1 Kosong'}
                  </div>
                  <p className="text-xs text-[#D1DDD5] leading-relaxed tabular-nums">
                    {champion
                      ? `Rekor ${Number(champion.bestScore || 0).toLocaleString('id-ID')} poin (Gel. ${
                          champion.bestWave
                        }/${activeMaxWaves}). Tantang dirimu melampaui skor ini!`
                      : 'Masukkan nama di banner atas dan selesaikan ronde pertama.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleFocusPlay}
                    className="mt-2 bg-[#E5C158] hover:brightness-105 text-[#1F1707] font-cozy font-bold text-xs py-2.5 px-4 rounded-md cursor-pointer transition"
                  >
                    Tantang Skor Sekarang
                  </button>
                </div>

                <SmartLinkSponsorButton
                  variant="menu"
                  id="menu-smartlink"
                  ads={runtimeConfig.ads}
                />
              </aside>
            </div>
          </section>

          {/* Slot Native Banner Adsterra di Bagian Bawah Beranda */}
          {runtimeConfig.ads.enableMenuNativeBanner && (
            <div className="mt-10">
              <NativeBannerSlot
                label={runtimeConfig.ads.nativeBannerLabelMenu || 'Rekomendasi Sponsor'}
                adCategory={
                  topicFilter === 'cek-fakta'
                    ? 'pendidikan'
                    : topicFilter === 'politik'
                    ? 'hukum'
                    : 'cek-fakta'
                }
                ads={runtimeConfig.ads}
              />
            </div>
          )}
        </main>
      )}

      <PortalFooter
        gameTitle={gameTitle}
        activeTopics={activeTopics}
        visitorStats={visitorStats}
        totalArticleReads={totalArticleReads}
        onNavigateHome={navigateHome}
        onNavigateLegal={navigateLegalPage}
        onScrollToLeaderboard={scrollToLeaderboard}
        onOpenHelp={onOpenHelp}
        onFocusPlay={handleFocusPlay}
      />

      <PrivacyNoticeBanner onOpenPrivacy={navigateLegalPage} />
    </div>
  );
};
