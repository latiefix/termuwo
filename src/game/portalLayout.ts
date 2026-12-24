import {
  ARTICLE_CATEGORIES,
  ARTICLE_CATEGORY_LABEL,
  buildArticleShareUrl,
  formatIsoDate,
  resolveArticleOgImageUrl,
  type ArticleCategory,
  type ArticleRecord,
} from './articles';
import { normalizeBaseOrigin } from './share';

export const NEWS_BRAND_NAME = 'TerMuWo News';
export const NEWS_SEO_TITLE =
  'TerMuWo News — Berita Politik Viral & Kabar Nasional Hari Ini | Game TerMuWo';
export const NEWS_SEO_DESCRIPTION =
  'TerMuWo News menyajikan rangkuman berita politik viral, hukum, ekonomi, dan cek fakta nasional hari ini secara berimbang, lengkap dengan game strategi gratis TerMuWo: Termul vs. Terwo.';

export type NewsTopicSlug =
  | 'all'
  | 'politik'
  | 'hukum'
  | 'ekonomi'
  | 'pendidikan'
  | 'asn-seleksi'
  | 'cek-fakta';

export interface NewsTopicDef {
  id: Exclude<NewsTopicSlug, 'all'>;
  label: string;
  keywords: ReadonlyArray<string>;
}

export const NEWS_TOPICS: ReadonlyArray<NewsTopicDef> = [
  {
    id: 'politik',
    label: 'Politik',
    keywords: [
      'presiden',
      'prabowo',
      'jokowi',
      'gibran',
      'anies',
      'pdip',
      'pdi-p',
      'megawati',
      'ganjar',
      'pramono',
      'pilpres',
      'pemilu',
      'kpu',
      'relawan',
      'dpr',
      'menteri',
      'mendagri',
      'kepala daerah',
      'kabinet',
      'pemerintah',
      'politik',
      'oposisi',
      'koalisi',
    ],
  },
  {
    id: 'hukum',
    label: 'Hukum & KPK',
    keywords: [
      'kpk',
      'tipikor',
      'uu ',
      'undang-undang',
      'uu ite',
      'mk',
      'mahkamah',
      'kejaksaan',
      'bpk',
      'bareskrim',
      'korupsi',
      'hibah',
      'hukum',
      'komdigi',
      'judi online',
      'siber',
      'bssn',
      'pemblokiran',
    ],
  },
  {
    id: 'ekonomi',
    label: 'Ekonomi',
    keywords: [
      'ekonomi',
      'energi',
      'pangan',
      'bbm',
      'lpg',
      'apbn',
      'apbd',
      'subsidi',
      'anggaran',
      'pajak',
      'bansos',
      'harga',
      'beras',
      'ekspor',
      'pasokan',
      'gaji',
      'tunjangan',
    ],
  },
  {
    id: 'pendidikan',
    label: 'Pendidikan',
    keywords: [
      'pendidikan',
      'kampus',
      'kuliah',
      'ukt',
      'universitas',
      'mahasiswa',
      'beasiswa',
      'sekolah',
      'sekolah rakyat',
      'ppg',
      'sertifikasi guru',
      'kemendikdasmen',
      'guru',
      'dosen',
      'eskalator sosial',
    ],
  },
  {
    id: 'asn-seleksi',
    label: 'ASN & Seleksi',
    keywords: [
      'cpns',
      'casn',
      'sscasn',
      'pppk',
      'pppk paruh waktu',
      'asn',
      'bkn',
      'menpan',
      'menpan-rb',
      'panselnas',
      'formasi',
      'skd',
      'skb',
      'sekolah kedinasan',
      'ikatan dinas',
      'pkn stan',
      'ipdn',
      'stis',
      'poltek ssn',
      'stmkg',
      'stin',
      'poltekip',
      'poltekim',
      'tenaga pendamping',
      'pendamping desa',
      'tpp',
      'pendamping pkh',
      'tksk',
      'pendamping sosial',
      'fasilitator',
      'pendamping halal',
      'pph',
      'bpjph',
      'kdkmp',
      'sppi',
      'bgn',
      'badan gizi nasional',
      'sppg',
      'mitra statistik',
      'sobat bps',
      'ppih',
      'petugas haji',
      'penyuluh',
      'kpps',
      'panwascam',
      'ppnpn',
      'blu',
      'rekrutmen bersama bumn',
      'fhci',
      'rekrutmen',
    ],
  },
  {
    id: 'cek-fakta',
    label: 'Cek Fakta',
    keywords: [
      'cek fakta',
      'hoaks',
      'hoax',
      'klarifikasi',
      'tautan palsu',
      'link palsu',
      'phishing',
      'disinformasi',
      'rekayasa',
    ],
  },
];

export function getNewsTopicLabel(topic: NewsTopicSlug): string {
  if (topic === 'all') return 'Semua';
  return NEWS_TOPICS.find((t) => t.id === topic)?.label || 'Berita';
}

function matchesKeyword(text: string, kw: string): boolean {
  const trimmed = kw.trim();
  if (!trimmed) return false;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

export function articleMatchesTopic(article: ArticleRecord, topic: NewsTopicSlug): boolean {
  if (topic === 'all') return true;
  const def = NEWS_TOPICS.find((t) => t.id === topic);
  if (!def) return true;
  const haystack = `${article.title} ${article.summary} ${article.sourceName || ''}`;
  return def.keywords.some((kw) => matchesKeyword(haystack, kw));
}

export type ContextualAdCategory =
  | 'politik'
  | 'hukum'
  | 'ekonomi'
  | 'cek-fakta'
  | 'digital'
  | 'pendidikan';

const AD_TOPIC_KEYWORDS: ReadonlyArray<{
  id: ContextualAdCategory;
  keywords: ReadonlyArray<string>;
}> = [
  {
    id: 'cek-fakta',
    keywords: NEWS_TOPICS.find((t) => t.id === 'cek-fakta')?.keywords || [],
  },
  {
    id: 'pendidikan',
    keywords: [
      ...(NEWS_TOPICS.find((t) => t.id === 'pendidikan')?.keywords || []),
      ...(NEWS_TOPICS.find((t) => t.id === 'asn-seleksi')?.keywords || []),
    ],
  },
  {
    id: 'digital',
    keywords: ['komdigi', 'judi online', 'situs', 'rekening', 'siber', 'bssn', 'digital', 'internet', 'media sosial'],
  },
  {
    id: 'hukum',
    keywords: ['kpk', 'tipikor', 'uu ', 'undang-undang', 'mk', 'mahkamah', 'kejaksaan', 'bpk', 'bareskrim', 'korupsi', 'hibah', 'hukum'],
  },
  {
    id: 'ekonomi',
    keywords: NEWS_TOPICS.find((t) => t.id === 'ekonomi')?.keywords || [],
  },
  {
    id: 'politik',
    keywords: NEWS_TOPICS.find((t) => t.id === 'politik')?.keywords || [],
  },
];

function countKeywordHits(text: string, keywords: ReadonlyArray<string>): number {
  let hits = 0;
  for (const kw of keywords) {
    if (matchesKeyword(text, kw)) hits += 1;
  }
  return hits;
}

export function resolveContextualAdCategory(article?: ArticleRecord | null): ContextualAdCategory {
  if (!article) return 'politik';
  const titleText = article.title || '';
  const summaryText = `${article.summary || ''} ${article.sourceName || ''}`;

  // Artikel berlabel eksplisit "Cek Fakta" / "Hoaks" / "Klarifikasi" di judul selalu pakai slot Cek Fakta
  const cekFaktaDef = AD_TOPIC_KEYWORDS.find((t) => t.id === 'cek-fakta');
  if (cekFaktaDef && countKeywordHits(titleText, cekFaktaDef.keywords) > 0) {
    return 'cek-fakta';
  }

  let bestTopic: ContextualAdCategory = 'politik';
  let bestScore = 0;

  for (const def of AD_TOPIC_KEYWORDS) {
    const score =
      countKeywordHits(titleText, def.keywords) * 3 + countKeywordHits(summaryText, def.keywords);
    if (score > bestScore) {
      bestScore = score;
      bestTopic = def.id;
    }
  }
  return bestTopic;
}

export function getActiveNewsTopics(articles: ReadonlyArray<ArticleRecord>): NewsTopicDef[] {
  const published = articles.filter((a) => a.status === 'published');
  return NEWS_TOPICS.filter((def) => published.some((a) => articleMatchesTopic(a, def.id)));
}

export function filterArticlesByTopicAndQuery(
  articles: ReadonlyArray<ArticleRecord>,
  topic: NewsTopicSlug,
  query: string
): ArticleRecord[] {
  const q = (query || '').trim().toLowerCase();
  return articles.filter((article) => {
    if (!articleMatchesTopic(article, topic)) return false;
    if (!q) return true;
    const hay = `${article.title} ${article.summary} ${article.body} ${article.sourceName || ''} ${article.sourceTitle || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

export interface HomeArticlePartition {
  lead: ArticleRecord | null;
  sidebarPicks: ArticleRecord[];
  grid: ArticleRecord[];
}

/**
 * Membagi daftar artikel beranda tanpa duplikasi slug sama sekali.
 * - Jika total <= 7 artikel: 1 Lead + sisa langsung di grid (0 duplikat di sidebar).
 * - Jika total > 7 artikel: 1 Lead + 3 di sidebar + sisa di grid (tetap 0 duplikat).
 */
export function partitionHomeArticles(articles: ReadonlyArray<ArticleRecord>): HomeArticlePartition {
  if (!articles || articles.length === 0) {
    return { lead: null, sidebarPicks: [], grid: [] };
  }
  const seen = new Set<string>();
  const unique: ArticleRecord[] = [];
  for (const item of articles) {
    if (!item?.slug || seen.has(item.slug)) continue;
    seen.add(item.slug);
    unique.push(item);
  }
  const lead = unique[0] || null;
  if (unique.length <= 7) {
    return { lead, sidebarPicks: [], grid: unique.slice(1) };
  }
  return {
    lead,
    sidebarPicks: unique.slice(1, 4),
    grid: unique.slice(4),
  };
}

/**
 * Mengembalikan hanya kategori yang benar-benar memiliki minimal 1 artikel tayang,
 * agar navigasi & footer tidak menampilkan rubrik kosong (buruk untuk UX & SEO).
 */
export function getActiveCategories(articles: ReadonlyArray<ArticleRecord>): ArticleCategory[] {
  const present = new Set<ArticleCategory>();
  for (const item of articles) {
    if (item.status === 'published') {
      present.add(item.category);
    }
  }
  return ARTICLE_CATEGORIES.map((c) => c.id).filter((id) => present.has(id));
}

export function escapeXmlText(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface FeedArticleItem {
  slug: string;
  title: string;
  summary: string;
  category: ArticleCategory;
  coverImageUrl: string;
  publishedAtMs: number;
  sourceName?: string;
}

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

/**
 * Menghasilkan XML Sitemap resmi Google News (maksimal artikel 48 jam terakhir).
 */
export function buildGoogleNewsSitemapXml(
  origin: string,
  publicationName: string,
  articles: ReadonlyArray<FeedArticleItem>,
  nowMs: number = Date.now()
): string {
  const base = normalizeBaseOrigin(origin);
  const safePubName = escapeXmlText(publicationName || NEWS_BRAND_NAME);
  const recent = articles
    .filter(
      (a) =>
        Number.isFinite(a.publishedAtMs) &&
        nowMs - a.publishedAtMs <= FORTY_EIGHT_HOURS_MS &&
        a.publishedAtMs <= nowMs + 60 * 60 * 1000
    )
    .sort((a, b) => b.publishedAtMs - a.publishedAtMs)
    .slice(0, 1000);

  const entries = recent.map((item) => {
    const loc = escapeXmlText(buildArticleShareUrl(base, item.slug));
    const pubDate = escapeXmlText(formatIsoDate(item.publishedAtMs));
    const title = escapeXmlText(item.title);
    const imgUrl = escapeXmlText(resolveArticleOgImageUrl(item.coverImageUrl, base));
    return [
      '  <url>',
      `    <loc>${loc}</loc>`,
      '    <news:news>',
      '      <news:publication>',
      `        <news:name>${safePubName}</news:name>`,
      '        <news:language>id</news:language>',
      '      </news:publication>',
      `      <news:publication_date>${pubDate}</news:publication_date>`,
      `      <news:title>${title}</news:title>`,
      '    </news:news>',
      '    <image:image>',
      `      <image:loc>${imgUrl}</image:loc>`,
      `      <image:title>${title}</image:title>`,
      '    </image:image>',
      '  </url>',
    ].join('\n');
  });

  const body = entries.length > 0 ? `\n${entries.join('\n')}\n` : '\n';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${body}</urlset>\n`;
}

/**
 * Menghasilkan RSS 2.0 Feed untuk Google News Publisher Center, aggregator & pembaca.
 */
export function buildRssFeedXml(
  origin: string,
  siteTitle: string,
  siteDescription: string,
  articles: ReadonlyArray<FeedArticleItem>
): string {
  const base = normalizeBaseOrigin(origin);
  const sorted = [...articles].sort((a, b) => b.publishedAtMs - a.publishedAtMs).slice(0, 50);
  const lastBuild = sorted[0]
    ? new Date(sorted[0].publishedAtMs).toUTCString()
    : new Date().toUTCString();

  const items = sorted.map((item) => {
    const link = escapeXmlText(buildArticleShareUrl(base, item.slug));
    const title = escapeXmlText(item.title);
    const desc = escapeXmlText(item.summary);
    const cat = escapeXmlText(ARTICLE_CATEGORY_LABEL[item.category] || 'Kabar');
    const pubDate = escapeXmlText(new Date(item.publishedAtMs).toUTCString());
    const imgUrl = escapeXmlText(resolveArticleOgImageUrl(item.coverImageUrl, base));
    return [
      '    <item>',
      `      <title>${title}</title>`,
      `      <link>${link}</link>`,
      `      <guid isPermaLink="true">${link}</guid>`,
      `      <pubDate>${pubDate}</pubDate>`,
      `      <category>${cat}</category>`,
      `      <description>${desc}</description>`,
      `      <enclosure url="${imgUrl}" type="image/jpeg" length="0" />`,
      '    </item>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXmlText(siteTitle)}</title>`,
    `    <link>${escapeXmlText(base)}/</link>`,
    `    <description>${escapeXmlText(siteDescription)}</description>`,
    '    <language>id-ID</language>',
    `    <lastBuildDate>${escapeXmlText(lastBuild)}</lastBuildDate>`,
    `    <atom:link href="${escapeXmlText(base)}/rss.xml" rel="self" type="application/rss+xml" />`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
