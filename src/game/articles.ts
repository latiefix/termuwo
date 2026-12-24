import { normalizeBaseOrigin } from './share';

export type ArticleCategory = 'kabar' | 'strategi' | 'update' | 'opini';
export type ArticleStatus = 'draft' | 'published';

export interface ArticleRecord {
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: ArticleCategory;
  status: ArticleStatus;
  coverImageUrl: string;
  sourceName?: string;
  sourceTitle?: string;
  sourceUrl?: string;
  publishedAtMs: number;
  authorUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const ARTICLE_CATEGORIES: ReadonlyArray<{
  id: ArticleCategory;
  label: string;
  accentClass: string;
}> = [
  { id: 'kabar', label: 'Kabar', accentClass: 'text-[#9A3412]' },
  { id: 'strategi', label: 'Strategi', accentClass: 'text-[#1B4332]' },
  { id: 'update', label: 'Update', accentClass: 'text-[#1E3A8A]' },
  { id: 'opini', label: 'Opini', accentClass: 'text-[#78350F]' },
];

export const ARTICLE_CATEGORY_LABEL: Record<ArticleCategory, string> = {
  kabar: 'Kabar',
  strategi: 'Strategi',
  update: 'Update',
  opini: 'Opini',
};

export const DEFAULT_ARTICLE_COVER = '/og-banner.webp';
export const DEFAULT_ARTICLE_OG_JPG = '/og-banner.jpg';

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,78}[a-z0-9]$/;
const LOCAL_COVER_REGEX = /^\/articles\/[a-z0-9-]{2,64}\.(?:webp|jpg)$/;
const ARTICLE_PATH_REGEX = /^\/berita\/([a-z0-9][a-z0-9-]{0,78}[a-z0-9])\/?$/i;

export function isValidArticleSlug(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  return SLUG_REGEX.test(raw.trim());
}

export function slugifyArticleTitle(title: string): string {
  const normalized = (title || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  if (normalized.length < 2) return '';
  return normalized;
}

export function sanitizeArticleHttpsUrl(raw: unknown, allowEmpty = true): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return allowEmpty ? '' : '';
  if (trimmed.length > 300) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (/\s/.test(parsed.href)) return '';
    return parsed.href.length <= 300 ? parsed.href : '';
  } catch {
    return '';
  }
}

export function isValidLocalArticleCover(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return (
    trimmed === DEFAULT_ARTICLE_COVER ||
    trimmed === DEFAULT_ARTICLE_OG_JPG ||
    LOCAL_COVER_REGEX.test(trimmed)
  );
}

export function sanitizeArticleCoverUrl(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_ARTICLE_COVER;
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_ARTICLE_COVER;
  if (isValidLocalArticleCover(trimmed)) return trimmed;
  const safeHttps = sanitizeArticleHttpsUrl(trimmed, true);
  return safeHttps || DEFAULT_ARTICLE_COVER;
}

/**
 * Mengembalikan URL gambar versi JPEG pendamping khusus untuk tag OpenGraph / Twitter Card
 * (agar preview link tetap tampil 100% di scraper WhatsApp, Facebook, X & Telegram lama),
 * sementara browser pengguna tetap memuat gambar ringan format .webp.
 */
export function resolveArticleOgImageUrl(coverImageUrl: string, origin: string): string {
  const safe = sanitizeArticleCoverUrl(coverImageUrl);
  if (safe.startsWith('https://')) return safe;
  const base = normalizeBaseOrigin(origin);
  if (safe === '/og-banner.webp' || safe === '/og-banner.jpg') {
    return `${base}/og-banner.jpg`;
  }
  if (/^\/articles\/[a-z0-9-]{2,64}\.webp$/.test(safe)) {
    return `${base}${safe.replace(/\.webp$/, '.jpg')}`;
  }
  if (/^\/articles\/[a-z0-9-]{2,64}\.jpg$/.test(safe)) {
    return `${base}${safe}`;
  }
  return `${base}/og-banner.jpg`;
}

export function getOgImageMimeType(imageUrl: string): string {
  if (/\.webp(?:\?|$)/i.test(imageUrl)) return 'image/webp';
  if (/\.png(?:\?|$)/i.test(imageUrl)) return 'image/png';
  return 'image/jpeg';
}

export function sanitizeArticleCategory(raw: unknown): ArticleCategory {
  if (raw === 'kabar' || raw === 'strategi' || raw === 'update' || raw === 'opini') {
    return raw;
  }
  return 'kabar';
}

export function sanitizeArticleStatus(raw: unknown): ArticleStatus {
  return raw === 'published' ? 'published' : 'draft';
}

export function cleanPlainText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Mengembalikan judul berita asli dalam format teks biasa (tanpa backlink) untuk
 * atribusi di bagian akhir artikel. Jika sourceTitle tidak tersimpan, akan dirapikan
 * dari segmen slug URL sumber bila tersedia.
 */
export function getPlainSourceTitle(article: {
  sourceTitle?: string;
  sourceUrl?: string;
  sourceName?: string;
}): string {
  const explicit = (article.sourceTitle || '').trim();
  if (explicit) return explicit;
  const rawUrl = (article.sourceUrl || '').trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const parts = parsed.pathname.split('/').filter(Boolean);
      const last = parts[parts.length - 1] || '';
      const cleaned = decodeURIComponent(last)
        .replace(/\.html?$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      if (cleaned.length >= 12 && /[a-z]/i.test(cleaned)) {
        return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
      }
    } catch {
      // Abaikan URL tidak valid
    }
  }
  return '';
}

export function splitArticleParagraphs(body: string): string[] {
  return (body || '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);
}

export function estimateReadMinutes(body: string): number {
  const words = (body || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export function formatArticleDateIndo(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function formatIsoDate(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return new Date().toISOString();
  try {
    return new Date(ms).toISOString();
  } catch {
    return new Date().toISOString();
  }
}

export function buildArticlePath(slug: string): string {
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (!isValidArticleSlug(cleanSlug)) return '/';
  return `/berita/${encodeURIComponent(cleanSlug)}`;
}

export function buildArticleShareUrl(baseUrl: string, slug: string): string {
  const origin = normalizeBaseOrigin(baseUrl);
  return `${origin}${buildArticlePath(slug)}`;
}

export type ArticleSharePlatform = 'wa' | 'fb' | 'x' | 'threads' | 'tg' | 'pin' | 'li';

export const ARTICLE_SHARE_CTA = 'Baca selengkapnya →';

/**
 * Menyusun pesan berbagi ringkas berisi judul berita + ajakan klik tautan
 * ("Baca selengkapnya → <url>") agar pembaca paham berita lengkap ada di link.
 */
export function buildArticleShareMessage(
  article: Pick<ArticleRecord, 'slug' | 'title'>,
  baseUrl: string
): string {
  const url = buildArticleShareUrl(baseUrl, article.slug);
  const titleOnly = (article.title || '').trim();
  if (!titleOnly) return `${ARTICLE_SHARE_CTA} ${url}`;
  return `${titleOnly}\n${ARTICLE_SHARE_CTA} ${url}`;
}

/**
 * Hanya menyusun tautan berbagi untuk platform yang mendukung berbagi link langsung
 * (WhatsApp, Facebook, X, Threads, Telegram, Pinterest, LinkedIn) dengan judul,
 * CTA "Baca selengkapnya →", dan tautan artikel ringkas (tanpa ringkasan panjang).
 */
export function buildArticleShareIntentUrl(
  article: Pick<ArticleRecord, 'slug' | 'title' | 'coverImageUrl'>,
  baseUrl: string,
  target: ArticleSharePlatform
): string {
  const origin = normalizeBaseOrigin(baseUrl);
  const url = buildArticleShareUrl(origin, article.slug);
  const titleOnly = (article.title || '').trim();
  const titleWithCta = titleOnly ? `${titleOnly}\n${ARTICLE_SHARE_CTA}` : ARTICLE_SHARE_CTA;
  const fullMessage = buildArticleShareMessage(article, origin);

  if (target === 'wa') {
    return `https://wa.me/?text=${encodeURIComponent(fullMessage)}`;
  }
  if (target === 'fb') {
    // Kebijakan Meta Facebook Sharer hanya mengizinkan parameter url (preview otomatis via OG tag)
    return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  }
  if (target === 'x') {
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(titleWithCta)}&url=${encodeURIComponent(url)}`;
  }
  if (target === 'threads') {
    return `https://www.threads.net/intent/post?text=${encodeURIComponent(fullMessage)}`;
  }
  if (target === 'pin') {
    const mediaUrl = resolveArticleOgImageUrl(article.coverImageUrl, origin);
    const pinDesc = titleOnly
      ? `${titleOnly} — ${ARTICLE_SHARE_CTA} Klik tautan.`
      : `${ARTICLE_SHARE_CTA} Klik tautan.`;
    return `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(url)}&media=${encodeURIComponent(mediaUrl)}&description=${encodeURIComponent(pinDesc)}`;
  }
  if (target === 'li') {
    // Kebijakan LinkedIn share-offsite hanya mengizinkan parameter url (preview otomatis via OG tag)
    return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  }
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(titleWithCta)}`;
}

export function parseArticleSlugFromPath(pathname: string | null | undefined): string | null {
  if (!pathname || typeof pathname !== 'string') return null;
  const clean = pathname.trim();
  const match = ARTICLE_PATH_REGEX.exec(clean);
  if (!match) return null;
  const candidate = decodeURIComponent(match[1]).toLowerCase();
  return isValidArticleSlug(candidate) ? candidate : null;
}

export function parseArticleSlugFromSearch(
  input: string | Record<string, unknown> | null | undefined
): string | null {
  if (!input) return null;
  let raw: unknown;
  if (typeof input === 'string') {
    const query = input.startsWith('?') ? input.slice(1) : input;
    if (!query) return null;
    raw = new URLSearchParams(query).get('artikel');
  } else if (typeof input === 'object') {
    raw = input.artikel;
  }
  const candidate = String(Array.isArray(raw) ? raw[0] : raw ?? '')
    .trim()
    .toLowerCase();
  return isValidArticleSlug(candidate) ? candidate : null;
}

export function parseArticleSlugFromLocation(
  pathname: string | null | undefined,
  search: string | Record<string, unknown> | null | undefined
): string | null {
  return parseArticleSlugFromPath(pathname) || parseArticleSlugFromSearch(search);
}

export interface ArticleValidationResult {
  valid: boolean;
  error?: string;
  normalized?: {
    slug: string;
    title: string;
    summary: string;
    body: string;
    category: ArticleCategory;
    status: ArticleStatus;
    coverImageUrl: string;
    sourceName: string;
    sourceUrl: string;
  };
}

export function validateArticleDraft(input: {
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: ArticleCategory;
  status: ArticleStatus;
  coverImageUrl: string;
  sourceName?: string;
  sourceUrl?: string;
}): ArticleValidationResult {
  const title = cleanPlainText(input.title, 120);
  const summary = cleanPlainText(input.summary, 280);
  const body = cleanPlainText(input.body, 12000);
  const rawSlug = (input.slug || '').trim().toLowerCase() || slugifyArticleTitle(title);
  const coverImageUrl = sanitizeArticleCoverUrl(input.coverImageUrl);
  const sourceName = cleanPlainText(input.sourceName || '', 60);
  const rawSourceUrl = (input.sourceUrl || '').trim();
  const sourceUrl = rawSourceUrl ? sanitizeArticleHttpsUrl(rawSourceUrl, true) : '';

  if (title.length < 4) {
    return { valid: false, error: 'Judul artikel minimal 4 karakter (maks. 120).' };
  }
  if (!isValidArticleSlug(rawSlug)) {
    return {
      valid: false,
      error: 'Slug hanya boleh huruf kecil, angka, dan tanda hubung (2–80 karakter).',
    };
  }
  if (summary.length < 10) {
    return { valid: false, error: 'Ringkasan artikel minimal 10 karakter (maks. 280).' };
  }
  if (body.length < 20) {
    return { valid: false, error: 'Isi artikel minimal 20 karakter (maks. 12.000).' };
  }
  if (rawSourceUrl && !sourceUrl) {
    return {
      valid: false,
      error: 'URL sumber harus valid dan diawali https:// (atau kosongkan).',
    };
  }
  if (
    input.coverImageUrl &&
    input.coverImageUrl.trim() &&
    !isValidLocalArticleCover(input.coverImageUrl) &&
    !sanitizeArticleHttpsUrl(input.coverImageUrl, true)
  ) {
    return {
      valid: false,
      error: 'URL gambar sampul harus diawali https://, /og-banner.webp, atau /articles/nama.webp.',
    };
  }

  return {
    valid: true,
    normalized: {
      slug: rawSlug,
      title,
      summary,
      body,
      category: sanitizeArticleCategory(input.category),
      status: sanitizeArticleStatus(input.status),
      coverImageUrl,
      sourceName,
      sourceUrl,
    },
  };
}

export function normalizeViewCount(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(100000000, Math.floor(num));
}

export function formatViewCountCompact(views: number): string {
  const safe = normalizeViewCount(views);
  if (safe >= 1000000) {
    const val = (safe / 1000000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val} jt`;
  }
  if (safe >= 1000) {
    const val = (safe / 1000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val} rb`;
  }
  return String(safe);
}

export function formatViewCountIndo(views: number): string {
  return `${formatViewCountCompact(views)} dibaca`;
}

export interface RankedPopularArticle {
  article: ArticleRecord;
  views: number;
}

export function rankPopularArticles(
  articles: ReadonlyArray<ArticleRecord>,
  viewCounts: Readonly<Record<string, number>>,
  excludeSlug?: string,
  maxItems = 3
): RankedPopularArticle[] {
  const exclude = (excludeSlug || '').trim().toLowerCase();
  const seen = new Set<string>();
  const rows: RankedPopularArticle[] = [];
  for (const article of articles) {
    if (!article || article.status !== 'published') continue;
    const slug = (article.slug || '').trim().toLowerCase();
    if (!slug || slug === exclude || seen.has(slug)) continue;
    seen.add(slug);
    rows.push({
      article,
      views: normalizeViewCount(viewCounts[slug] ?? 0),
    });
  }
  rows.sort((a, b) => {
    if (b.views !== a.views) return b.views - a.views;
    return b.article.publishedAtMs - a.article.publishedAtMs;
  });
  return rows.slice(0, Math.max(0, maxItems));
}
