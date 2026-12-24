import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  sanitizeArticleCoverUrl,
  sanitizeArticleHttpsUrl,
  type ArticleRecord,
  type ArticleStatus,
} from '../game/articles';
import { getJakartaDateKey } from '../game/analytics';
import {
  ALLOWED_RSS_HOSTS,
  AUTO_NEWS_MANUAL_COOLDOWN_MS,
  DEFAULT_AUTO_NEWS_CONFIG,
  TRUSTED_RSS_SOURCES,
  classifyGovernmentTopic,
  getScheduleEvaluation,
  isDuplicateCandidate,
  parseRssItemsXml,
  sanitizeAutoNewsConfig,
  validateRewrittenArticle,
  type AutoNewsArticleRecord,
  type AutoNewsConfig,
  type AutoNewsRunLog,
  type RawRssCandidate,
} from '../game/autoNews';

const AUTO_NEWS_STORE_PATH =
  process.env.TERMUWO_AUTO_NEWS_STORE_PATH || '/tmp/termuwo-auto-news-store.json';
const MAX_AUTO_ARTICLES = 120;
const MAX_RUN_LOGS = 30;
const MAX_RSS_BYTES = 1_500_000;

interface AutoNewsStoreData {
  config: AutoNewsConfig;
  articles: AutoNewsArticleRecord[];
  logs: AutoNewsRunLog[];
  lastRunAtMs: number;
}

function loadAutoNewsStore(): AutoNewsStoreData {
  try {
    if (fs.existsSync(AUTO_NEWS_STORE_PATH)) {
      const raw = fs.readFileSync(AUTO_NEWS_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AutoNewsStoreData>;
      return {
        config: sanitizeAutoNewsConfig(parsed.config, DEFAULT_AUTO_NEWS_CONFIG),
        articles: Array.isArray(parsed.articles) ? parsed.articles.slice(0, MAX_AUTO_ARTICLES) : [],
        logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, MAX_RUN_LOGS) : [],
        lastRunAtMs: typeof parsed.lastRunAtMs === 'number' ? parsed.lastRunAtMs : 0,
      };
    }
  } catch {
    // Gunakan store awal bersih jika file rusak/tidak terbaca
  }
  return {
    config: { ...DEFAULT_AUTO_NEWS_CONFIG },
    articles: [],
    logs: [],
    lastRunAtMs: 0,
  };
}

let state: AutoNewsStoreData = loadAutoNewsStore();
let isCycleRunning = false;

function saveAutoNewsStore(): void {
  try {
    const dir = path.dirname(AUTO_NEWS_STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(AUTO_NEWS_STORE_PATH, JSON.stringify(state, null, 2), { mode: 0o600 });
  } catch {
    // Non-fatal di filesystem read-only; state tetap aktif di memori
  }
}

function appendLog(entry: Omit<AutoNewsRunLog, 'id' | 'atMs'>, atMs: number = Date.now()): void {
  const row: AutoNewsRunLog = {
    id: crypto.randomBytes(6).toString('hex'),
    atMs,
    ...entry,
  };
  state.logs = [row, ...state.logs].slice(0, MAX_RUN_LOGS);
}

function getTodayAutoArticleCount(nowMs: number = Date.now()): number {
  const todayKey = getJakartaDateKey(nowMs);
  return state.articles.filter((a) => getJakartaDateKey(a.publishedAtMs) === todayKey).length;
}

export function getAutoNewsPublicArticles(): AutoNewsArticleRecord[] {
  return state.articles
    .filter((a) => a.status === 'published')
    .sort((a, b) => b.publishedAtMs - a.publishedAtMs);
}

export function getAutoNewsPublicBySlug(slug: string): AutoNewsArticleRecord | null {
  const clean = (slug || '').trim().toLowerCase();
  if (!clean) return null;
  return (
    state.articles.find((a) => a.slug === clean && a.status === 'published') || null
  );
}

export function getAutoNewsAdminState(nowMs: number = Date.now()) {
  const todayCount = getTodayAutoArticleCount(nowMs);
  const schedule = getScheduleEvaluation(state.config, todayCount, state.lastRunAtMs, nowMs);
  return {
    config: state.config,
    todayCount,
    lastRunAtMs: state.lastRunAtMs,
    isRunning: isCycleRunning,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    cronSecretConfigured: Boolean(process.env.AUTO_NEWS_CRON_SECRET?.trim()),
    schedule,
    articles: [...state.articles].sort((a, b) => b.publishedAtMs - a.publishedAtMs),
    logs: state.logs,
    sources: TRUSTED_RSS_SOURCES,
  };
}

export function updateAutoNewsConfig(input: unknown): AutoNewsConfig {
  state.config = sanitizeAutoNewsConfig(input, state.config);
  saveAutoNewsStore();
  return state.config;
}

export function setAutoNewsArticleStatus(slug: string, status: ArticleStatus): AutoNewsArticleRecord | null {
  const clean = (slug || '').trim().toLowerCase();
  const target = state.articles.find((a) => a.slug === clean);
  if (!target) return null;
  target.status = status === 'published' ? 'published' : 'draft';
  target.updatedAt = new Date().toISOString();
  saveAutoNewsStore();
  return target;
}

export function markAutoNewsArticleSynced(slug: string): boolean {
  const clean = (slug || '').trim().toLowerCase();
  const target = state.articles.find((a) => a.slug === clean);
  if (!target) return false;
  target.syncedToFirestore = true;
  target.updatedAt = new Date().toISOString();
  saveAutoNewsStore();
  return true;
}

export function deleteAutoNewsArticle(slug: string): boolean {
  const clean = (slug || '').trim().toLowerCase();
  const prevLen = state.articles.length;
  state.articles = state.articles.filter((a) => a.slug !== clean);
  if (state.articles.length === prevLen) return false;
  saveAutoNewsStore();
  return true;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function fetchSafeRssXml(url: string): Promise<string | null> {
  const safeUrl = sanitizeArticleHttpsUrl(url, false);
  if (!safeUrl) return null;
  let parsed: URL;
  try {
    parsed = new URL(safeUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_RSS_HOSTS.has(parsed.host)) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TerMuWoNewsBot/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9',
      },
      redirect: 'manual',
    });
    if (!resp.ok || resp.status >= 300) return null;
    const contentLength = Number(resp.headers.get('content-length') || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_RSS_BYTES) return null;
    const text = await resp.text();
    if (text.length > MAX_RSS_BYTES) return null;
    return text;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function collectRankedCandidates(
  sourceIds: ReadonlyArray<string>,
  existingArticles: ReadonlyArray<ArticleRecord>
): Promise<Array<RawRssCandidate & { topic: AutoNewsArticleRecord['autoTopic']; coverImageUrl: string; score: number }>> {
  const activeSources = TRUSTED_RSS_SOURCES.filter((s) => sourceIds.includes(s.id));
  const feeds = await Promise.all(
    activeSources.map(async (src) => {
      const xml = await fetchSafeRssXml(src.url);
      if (!xml) return [];
      return parseRssItemsXml(xml, src.id, src.name, 20);
    })
  );

  const flat = feeds.flat();
  const nowMs = Date.now();
  const maxAgeMs = 72 * 60 * 60 * 1000; // Fokus berita 3 hari terakhir agar tetap segar
  const seenLinks = new Set<string>();
  const ranked: Array<
    RawRssCandidate & { topic: AutoNewsArticleRecord['autoTopic']; coverImageUrl: string; score: number }
  > = [];

  for (const cand of flat) {
    if (seenLinks.has(cand.link)) continue;
    seenLinks.add(cand.link);
    if (cand.pubDateMs < nowMs - maxAgeMs) continue;
    const topicInfo = classifyGovernmentTopic(cand.title, cand.description);
    if (!topicInfo) continue;
    if (isDuplicateCandidate(cand, existingArticles)) continue;

    // Bonus kesegaran untuk berita 24 jam terakhir
    const ageHours = Math.max(0, (nowMs - cand.pubDateMs) / 3_600_000);
    const freshnessBonus = ageHours <= 6 ? 3 : ageHours <= 24 ? 2 : 0;
    ranked.push({
      ...cand,
      topic: topicInfo.topic,
      coverImageUrl: topicInfo.coverImageUrl,
      score: topicInfo.score + freshnessBonus,
    });
  }

  return ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.pubDateMs - a.pubDateMs;
  });
}

async function rewriteCandidateWithGemini(
  ai: GoogleGenAI,
  candidate: RawRssCandidate & { topic: AutoNewsArticleRecord['autoTopic'] }
): Promise<{ title: string; summary: string; body: string; slug: string }> {
  const topicLabelMap: Record<AutoNewsArticleRecord['autoTopic'], string> = {
    politik: 'Politik',
    hukum: 'Hukum & KPK',
    ekonomi: 'Ekonomi',
    pendidikan: 'Pendidikan',
    'asn-seleksi': 'ASN & Seleksi',
    'cek-fakta': 'Cek Fakta',
  };

  const systemInstruction = [
    'Anda adalah editor senior redaksi berita nasional berbahasa Indonesia untuk TerMuWo News.',
    'Tugas Anda: menulis ulang (rewrite) 100% dari awal sebuah berita kebijakan publik/pemerintahan/oposisi agar sepenuhnya unik, bebas duplicate content di Google & Bing, netral, berimbang, dan mudah dicerna masyarakat umum.',
    'Aturan wajib:',
    '1. Gunakan sudut pandang, struktur kalimat, dan pilihan kata yang benar-benar baru — DILARANG menyalin kalimat mentah dari sumber.',
    '2. Jangan mengarang angka, tanggal, nomor surat, atau kutipan langsung yang tidak ada pada bahan sumber. Tetap setia pada fakta yang tersedia.',
    '3. Nada profesional, netral, berimbang (tidak memihak kubu pemerintah maupun oposisi).',
    '4. Jangan sertakan URL, backlink, tag HTML, tanda bintang markdown, atau kata "tautan".',
    '5. Panjang isi artikel 4 sampai 6 paragraf (sekitar 220–360 kata), dipisahkan tepat oleh dua baris baru (\\n\\n).',
    '6. Judul harus baru, informatif, tidak clickbait murahan, 50–105 karakter.',
    '7. Ringkasan 1–2 kalimat padat, 100–240 karakter.',
  ].join('\n');

  const prompt = [
    `Rubrik: ${topicLabelMap[candidate.topic]}`,
    `Media Rujukan: ${candidate.sourceName}`,
    `Judul Sumber: ${candidate.title}`,
    `Ringkasan Sumber: ${candidate.description || '(tidak ada ringkasan tambahan)'}`,
    '',
    'Tulis ulang menjadi satu artikel berita baru yang unik, akurat, dan siap tayang dalam format JSON.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Judul berita baru yang unik dan informatif.' },
          summary: { type: 'string', description: 'Ringkasan padat 1-2 kalimat tanpa link.' },
          body: {
            type: 'string',
            description: 'Isi berita 4-6 paragraf (220-360 kata), pisahkan paragraf dengan \\n\\n.',
          },
        },
        required: ['title', 'summary', 'body'],
      },
    },
  });

  const rawJson = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(rawJson) as { title?: unknown; summary?: unknown; body?: unknown };
  const checked = validateRewrittenArticle(parsed, candidate.title);
  if (!checked.valid) {
    throw new Error(checked.reason);
  }
  return checked;
}

export interface AutoNewsCycleResult {
  ok: boolean;
  status: 'published' | 'draft' | 'skipped' | 'error';
  message: string;
  article?: AutoNewsArticleRecord;
}

export async function runAutoNewsCycle(options: {
  reason: 'schedule' | 'cron' | 'manual';
  existingArticles: ReadonlyArray<ArticleRecord>;
  force?: boolean;
}): Promise<AutoNewsCycleResult> {
  const nowMs = Date.now();
  if (isCycleRunning) {
    return { ok: false, status: 'skipped', message: 'Proses auto-update sedang berjalan.' };
  }

  const todayCount = getTodayAutoArticleCount(nowMs);
  if (!options.force) {
    const evalState = getScheduleEvaluation(state.config, todayCount, state.lastRunAtMs, nowMs);
    if (!evalState.dueNow) {
      return { ok: true, status: 'skipped', message: evalState.reason };
    }
  } else if (state.lastRunAtMs > 0 && nowMs - state.lastRunAtMs < AUTO_NEWS_MANUAL_COOLDOWN_MS) {
    return {
      ok: false,
      status: 'skipped',
      message: 'Tunggu sekitar 20 detik sebelum mengambil berita berikutnya.',
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    const msg = 'Kunci Gemini server (GEMINI_API_KEY) belum tersedia di environment.';
    appendLog({ reason: options.reason, status: 'error', message: msg }, nowMs);
    saveAutoNewsStore();
    return { ok: false, status: 'error', message: msg };
  }

  isCycleRunning = true;
  try {
    const combinedExisting: ArticleRecord[] = [
      ...options.existingArticles,
      ...state.articles,
    ];
    const ranked = await collectRankedCandidates(state.config.sourceIds, combinedExisting);
    if (ranked.length === 0) {
      const msg = 'Tidak ada berita pemerintah/oposisi baru yang lolos filter duplikat saat ini.';
      appendLog({ reason: options.reason, status: 'skipped', message: msg }, nowMs);
      saveAutoNewsStore();
      return { ok: true, status: 'skipped', message: msg };
    }

    // Coba maksimal 2 kandidat teratas bila kandidat pertama gagal validasi rewrite
    let lastError = 'Gagal menulis ulang artikel.';
    for (const candidate of ranked.slice(0, 2)) {
      try {
        const rewritten = await rewriteCandidateWithGemini(ai, candidate);
        if (combinedExisting.some((a) => a.slug === rewritten.slug)) {
          lastError = 'Slug hasil tulis ulang sudah ada di daftar artikel.';
          continue;
        }
        const record: AutoNewsArticleRecord = {
          slug: rewritten.slug,
          title: rewritten.title,
          summary: rewritten.summary,
          body: rewritten.body,
          category: 'kabar',
          status: state.config.publishMode,
          coverImageUrl: sanitizeArticleCoverUrl(candidate.coverImageUrl),
          sourceName: candidate.sourceName,
          sourceTitle: candidate.title,
          sourceUrl: candidate.link,
          publishedAtMs: nowMs,
          createdAt: new Date(nowMs).toISOString(),
          updatedAt: new Date(nowMs).toISOString(),
          autoGenerated: true,
          autoSourceId: candidate.sourceId,
          autoTopic: candidate.topic,
          syncedToFirestore: false,
        };

        state.articles = [record, ...state.articles].slice(0, MAX_AUTO_ARTICLES);
        state.lastRunAtMs = nowMs;
        const statusText = record.status === 'published' ? 'terbit' : 'tersimpan sebagai draft';
        const msg = `Berhasil ${statusText}: "${record.title}" (${record.sourceName})`;
        appendLog(
          {
            reason: options.reason,
            status: record.status,
            message: msg,
            articleSlug: record.slug,
            sourceName: record.sourceName,
          },
          nowMs
        );
        saveAutoNewsStore();
        return { ok: true, status: record.status, message: msg, article: record };
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Gagal menghubungi layanan rewrite.';
      }
    }

    appendLog({ reason: options.reason, status: 'error', message: lastError }, nowMs);
    saveAutoNewsStore();
    return { ok: false, status: 'error', message: lastError };
  } finally {
    isCycleRunning = false;
  }
}
