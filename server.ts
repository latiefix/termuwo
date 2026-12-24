import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DEFAULT_RUNTIME_CONFIG,
  sanitizeRuntimeConfig,
  type AppRuntimeConfig,
} from './src/game/config';
import {
  aggregateAnalyticsSessions,
  getJakartaDateKey,
  mapIndonesianProvinceCode,
  mapTimezoneToRegionLabel,
  mergeAnalyticsSessionLists,
  normalizeCityLabel,
  shiftDateKey,
  type AnalyticsRangePreset,
  type AnalyticsSessionRecord,
} from './src/game/analytics';
import {
  buildDynamicOgMeta,
  escapeHtmlAttr,
  normalizeBaseOrigin,
  parseChallengeFromSearch,
} from './src/game/share';
import {
  ARTICLE_CATEGORY_LABEL,
  DEFAULT_ARTICLE_COVER,
  buildArticleShareUrl,
  formatIsoDate,
  getOgImageMimeType,
  parseArticleSlugFromLocation,
  resolveArticleOgImageUrl,
  sanitizeArticleCategory,
  sanitizeArticleCoverUrl,
  splitArticleParagraphs,
  type ArticleCategory,
} from './src/game/articles';
import {
  NEWS_BRAND_NAME,
  NEWS_SEO_DESCRIPTION,
  NEWS_SEO_TITLE,
  buildGoogleNewsSitemapXml,
  buildRssFeedXml,
  escapeXmlText,
  type FeedArticleItem,
} from './src/game/portalLayout';
import { CURATED_SEED_ARTICLES, findSeedArticleBySlug } from './src/game/seedArticles';
import { LEGAL_PAGES, LEGAL_PAGE_MAP, parseLegalSlugFromPath } from './src/game/legal';
import type { ArticleRecord } from './src/game/articles';
import type { PlayerDeviceType } from './src/game/types';
import {
  deleteAutoNewsArticle,
  getAutoNewsAdminState,
  getAutoNewsPublicArticles,
  getAutoNewsPublicBySlug,
  markAutoNewsArticleSynced,
  runAutoNewsCycle,
  setAutoNewsArticleStatus,
  updateAutoNewsConfig,
} from './src/server/autoNewsService';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const STORE_PATH = process.env.TERMUL_ADMIN_STORE_PATH || '/tmp/termul-lincah-admin-store.json';
const ANALYTICS_STORE_PATH =
  process.env.TERMUL_ANALYTICS_STORE_PATH || '/tmp/termul-lincah-analytics.json';
const FIREBASE_APPLET_META = (() => {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
    return {
      projectId: parsed.projectId || '',
      databaseId: parsed.firestoreDatabaseId || '(default)',
    };
  } catch {
    return { projectId: '', databaseId: '(default)' };
  }
})();
const FIREBASE_PROJECT_ID = FIREBASE_APPLET_META.projectId;
const FIREBASE_DATABASE_ID = FIREBASE_APPLET_META.databaseId;

const ADMIN_GOOGLE_OWNER_EMAIL = 'latiefix@gmail.com';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface StoredAdminCredential {
  username: string;
  salt: string;
  passwordHash: string;
  updatedAt: string;
}

interface PublicStatsBaseline {
  dateKey: string;
  todayVisitors: number;
  yesterdayVisitors: number;
  totalVisitors: number;
  updatedAtMs: number;
}

interface BackendStoreData {
  adminCredential: StoredAdminCredential | null;
  tokenEpoch: number;
  config: AppRuntimeConfig;
  statsBaseline?: PublicStatsBaseline | null;
}

const TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

function sanitizeStatsBaseline(raw: unknown): PublicStatsBaseline | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const dateKey = typeof obj.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey) ? obj.dateKey : '';
  if (!dateKey) return null;
  const clampInt = (v: unknown) =>
    Number.isFinite(Number(v)) ? Math.max(0, Math.min(10_000_000, Math.floor(Number(v)))) : 0;
  return {
    dateKey,
    todayVisitors: clampInt(obj.todayVisitors),
    yesterdayVisitors: clampInt(obj.yesterdayVisitors),
    totalVisitors: clampInt(obj.totalVisitors),
    updatedAtMs: clampInt(obj.updatedAtMs) || Date.now(),
  };
}

function loadStore(): BackendStoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<BackendStoreData>;
      const cred =
        parsed.adminCredential &&
        typeof parsed.adminCredential.username === 'string' &&
        typeof parsed.adminCredential.salt === 'string' &&
        typeof parsed.adminCredential.passwordHash === 'string'
          ? parsed.adminCredential
          : null;
      return {
        adminCredential: cred,
        tokenEpoch: typeof parsed.tokenEpoch === 'number' ? parsed.tokenEpoch : 1,
        config: sanitizeRuntimeConfig(parsed.config, DEFAULT_RUNTIME_CONFIG),
        statsBaseline: sanitizeStatsBaseline(parsed.statsBaseline),
      };
    }
  } catch {
    // Fallback to clean initial state if store file is unreadable
  }
  return {
    adminCredential: null,
    tokenEpoch: 1,
    config: sanitizeRuntimeConfig({}, DEFAULT_RUNTIME_CONFIG),
    statsBaseline: null,
  };
}

let store: BackendStoreData = loadStore();

function saveStore(): void {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), { mode: 0o600 });
  } catch {
    // Non-fatal in read-only filesystems; in-memory state stays active
  }
}

const MAX_ANALYTICS_SESSIONS = 10000;

function loadAnalyticsSessions(): AnalyticsSessionRecord[] {
  try {
    if (fs.existsSync(ANALYTICS_STORE_PATH)) {
      const raw = fs.readFileSync(ANALYTICS_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.slice(-MAX_ANALYTICS_SESSIONS) as AnalyticsSessionRecord[];
      }
    }
  } catch {
    // Ignore unreadable analytics file
  }
  return [];
}

let analyticsSessions: AnalyticsSessionRecord[] = loadAnalyticsSessions();
let analyticsWriteTimer: ReturnType<typeof setTimeout> | null = null;
const ONLINE_WINDOW_MS = 5 * 60 * 1000;
const activePresenceMap = new Map<string, number>();

function pruneActivePresence(nowMs: number): number {
  const cutoff = nowMs - ONLINE_WINDOW_MS;
  for (const [sid, seenMs] of activePresenceMap.entries()) {
    if (seenMs < cutoff) {
      activePresenceMap.delete(sid);
    }
  }
  return activePresenceMap.size;
}

function computePublicVisitorStats(nowMs: number = Date.now()) {
  const todayKey = getJakartaDateKey(nowMs);
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const onlineNow = pruneActivePresence(nowMs);

  const uniqueTotal = new Set<string>();
  const uniqueToday = new Set<string>();
  const uniqueYesterday = new Set<string>();

  for (const rec of analyticsSessions) {
    if (!rec || !rec.sessionId) continue;
    uniqueTotal.add(rec.sessionId);
    if (rec.dateKey === todayKey) uniqueToday.add(rec.sessionId);
    else if (rec.dateKey === yesterdayKey) uniqueYesterday.add(rec.sessionId);
  }

  let todayVisitors = uniqueToday.size;
  let yesterdayVisitors = uniqueYesterday.size;
  let totalVisitors = uniqueTotal.size;

  const base = store.statsBaseline;
  if (base) {
    if (base.dateKey === todayKey) {
      todayVisitors = Math.max(todayVisitors, base.todayVisitors);
      yesterdayVisitors = Math.max(yesterdayVisitors, base.yesterdayVisitors);
    } else if (base.dateKey === yesterdayKey) {
      yesterdayVisitors = Math.max(yesterdayVisitors, base.todayVisitors);
    }
    totalVisitors = Math.max(totalVisitors, base.totalVisitors);
  }

  return {
    onlineNow,
    todayVisitors,
    yesterdayVisitors,
    totalVisitors,
    dateKey: todayKey,
    updatedAtMs: nowMs,
  };
}

function flushAnalyticsToDisk(): void {
  try {
    const dir = path.dirname(ANALYTICS_STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(ANALYTICS_STORE_PATH, JSON.stringify(analyticsSessions), { mode: 0o600 });
  } catch {
    // Non-fatal in read-only filesystems
  }
}

function scheduleAnalyticsSave(): void {
  if (analyticsWriteTimer) return;
  analyticsWriteTimer = setTimeout(() => {
    analyticsWriteTimer = null;
    flushAnalyticsToDisk();
  }, 1500);
}

function extractProxyGeo(
  req: Request,
  timezoneRaw: unknown
): {
  regionCountry?: string;
  regionProvince?: string;
  regionCity?: string;
  timezoneRegion: string;
  geoSource: 'proxy_header' | 'timezone_only';
} {
  const headerVal = (name: string): string => {
    const raw = req.headers[name];
    return typeof raw === 'string' ? raw.trim() : '';
  };

  const country = (
    headerVal('x-appengine-country') ||
    headerVal('cf-ipcountry') ||
    headerVal('x-vercel-ip-country') ||
    headerVal('x-geo-country')
  ).toUpperCase();

  const rawRegion =
    headerVal('x-appengine-region') ||
    headerVal('cf-region') ||
    headerVal('x-vercel-ip-country-region') ||
    headerVal('x-geo-region');

  const rawCity =
    headerVal('x-appengine-city') ||
    headerVal('cf-ipcity') ||
    headerVal('x-vercel-ip-city') ||
    headerVal('x-geo-city');

  const regionProvince = mapIndonesianProvinceCode(country, rawRegion);
  const regionCity = normalizeCityLabel(rawCity);
  const timezoneRegion = mapTimezoneToRegionLabel(timezoneRaw);

  if (regionProvince || regionCity) {
    return {
      regionCountry: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
      regionProvince,
      regionCity,
      timezoneRegion,
      geoSource: 'proxy_header',
    };
  }

  return {
    regionCountry: country && /^[A-Z]{2}$/.test(country) && country !== 'ZZ' ? country : undefined,
    timezoneRegion,
    geoSource: 'timezone_only',
  };
}

function hashPasswordScrypt(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64);
  return { salt, hash: derived.toString('hex') };
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function timingSafeHexEqual(hexA: string, hexB: string): boolean {
  try {
    const bufA = Buffer.from(hexA, 'hex');
    const bufB = Buffer.from(hexB, 'hex');
    if (bufA.length === 0 || bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function getEnvAdminUsername(): string {
  const envUser = process.env.ADMIN_USERNAME?.trim();
  return envUser || 'latiefix';
}

function hasEnvAdminPassword(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0);
}

function verifyAdminLogin(usernameInput: string, passwordInput: string): boolean {
  const userNorm = usernameInput.trim().toLowerCase();
  if (!userNorm || !passwordInput) return false;

  if (store.adminCredential) {
    const expectedUser = store.adminCredential.username.trim().toLowerCase();
    if (!timingSafeTextEqual(userNorm, expectedUser)) return false;
    const { hash } = hashPasswordScrypt(passwordInput, store.adminCredential.salt);
    return timingSafeHexEqual(hash, store.adminCredential.passwordHash);
  }

  const envPassword = process.env.ADMIN_PASSWORD;
  if (!envPassword) return false;
  const expectedUser = getEnvAdminUsername().toLowerCase();
  return timingSafeTextEqual(userNorm, expectedUser) && timingSafeTextEqual(passwordInput, envPassword);
}

interface SessionTokenPayload {
  sub: string;
  epoch: number;
  iat: number;
  exp: number;
}

function issueSessionToken(username: string): { token: string; expiresAt: number } {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + 60 * 60 * 12; // 12 jam
  const payload: SessionTokenPayload = {
    sub: username,
    epoch: store.tokenEpoch,
    iat: nowSec,
    exp: expSec,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return { token: `${encodedPayload}.${sig}`, expiresAt: expSec * 1000 };
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed || typeof parsed.sub !== 'string' || parsed.exp <= nowSec) return null;
    if (parsed.epoch !== store.tokenEpoch) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Rate limit sederhana untuk endpoint sensitif auth
const authAttemptMap = new Map<string, { count: number; resetAt: number }>();
function checkAuthRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  if (authAttemptMap.size > 500) {
    for (const [key, val] of authAttemptMap.entries()) {
      if (val.resetAt <= now) authAttemptMap.delete(key);
    }
  }
  const entry = authAttemptMap.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttemptMap.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    next();
    return;
  }
  entry.count += 1;
  if (entry.count > 15) {
    res.status(429).json({
      error: 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit sebelum mencoba lagi.',
    });
    return;
  }
  next();
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    res.status(401).json({ error: 'Sesi admin diperlukan.' });
    return;
  }
  const payload = verifySessionToken(match[1].trim());
  if (!payload) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau sudah kedaluwarsa.' });
    return;
  }
  (req as Request & { adminUser?: string }).adminUser = payload.sub;
  next();
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedGoogleCerts && cachedGoogleCerts.expiresAt > now) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Gagal mengambil sertifikat verifikasi Google.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  cachedGoogleCerts = { certs, expiresAt: now + ttlSec * 1000 };
  return certs;
}

async function verifyFirebaseOwnerIdToken(idToken: string): Promise<{ email: string }> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Project ID Firebase belum terkonfigurasi.');
  }
  const segments = idToken.split('.');
  if (segments.length !== 3) {
    throw new Error('Format token Google tidak valid.');
  }
  const [headerB64, payloadB64, signatureB64] = segments;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Algoritma atau key ID token tidak valid.');
  }

  const certs = await fetchGooglePublicCerts();
  const pemCert = certs[header.kid];
  if (!pemCert) {
    throw new Error('Sertifikat publik Google tidak ditemukan untuk token ini.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = Buffer.from(signatureB64, 'base64url');
  if (!verifier.verify(pemCert, sigBuf)) {
    throw new Error('Tanda tangan token Google tidak sah.');
  }

  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Audience token tidak cocok dengan proyek ini.');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Issuer token tidak sah.');
  }
  if (!payload.sub || !payload.exp || payload.exp <= nowSec || (payload.iat && payload.iat > nowSec + 120)) {
    throw new Error('Token Google sudah kedaluwarsa.');
  }
  if (
    !payload.email ||
    !payload.email_verified ||
    payload.email.toLowerCase() !== ADMIN_GOOGLE_OWNER_EMAIL
  ) {
    throw new Error(`Hanya akun pemilik ${ADMIN_GOOGLE_OWNER_EMAIL} yang dapat mereset password admin.`);
  }

  return { email: payload.email };
}

function validateUsernameFormat(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(trimmed)) return null;
  return trimmed;
}

function validatePasswordStrength(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 6 || raw.length > 128) return null;
  return raw;
}

async function createAppServer(): Promise<http.Server> {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

function resolveRequestOrigin(req: Request): string {
  const configuredAppUrl = process.env.APP_URL?.trim();
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || req.get('host') || '';
  if (host) {
    const proto = forwardedProto === 'https' || forwardedProto === 'http'
      ? forwardedProto
      : /^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$/i.test(host)
      ? 'http'
      : 'https';
    return normalizeBaseOrigin(`${proto}://${host}`);
  }
  return configuredAppUrl ? normalizeBaseOrigin(configuredAppUrl) : 'https://termuwo.app';
}

interface OgArticlePreview {
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: ArticleCategory;
  coverImageUrl: string;
  sourceName?: string;
  publishedAtMs: number;
}

const ogArticleCache = new Map<string, { value: OgArticlePreview | null; expiresAt: number }>();

async function fetchPublishedArticleForOg(slug: string): Promise<OgArticlePreview | null> {
  if (!FIREBASE_PROJECT_ID || !FIREBASE_DATABASE_ID) return null;
  const now = Date.now();
  const cached = ogArticleCache.get(slug);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(
    FIREBASE_DATABASE_ID
  )}/documents/articles/${encodeURIComponent(slug)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const resp = await fetch(endpoint, { signal: controller.signal });
    if (!resp.ok) {
      if (ogArticleCache.size > 200) ogArticleCache.clear();
      ogArticleCache.set(slug, { value: null, expiresAt: now + 30_000 });
      return null;
    }
    const json = (await resp.json()) as {
      fields?: Record<string, { stringValue?: string; integerValue?: string }>;
    };
    const fields = json.fields || {};
    const status = fields.status?.stringValue || '';
    const title = (fields.title?.stringValue || '').trim().slice(0, 120);
    const summary = (fields.summary?.stringValue || '').trim().slice(0, 280);
    const body = (fields.body?.stringValue || '').trim().slice(0, 12000);
    const category = sanitizeArticleCategory(fields.category?.stringValue);
    const coverRaw = fields.coverImageUrl?.stringValue || DEFAULT_ARTICLE_COVER;
    const sourceName = (fields.sourceName?.stringValue || '').trim().slice(0, 60);
    const publishedAtMs = Number(fields.publishedAtMs?.integerValue || Date.now());
    if (status !== 'published' || title.length < 4 || summary.length < 10) {
      ogArticleCache.set(slug, { value: null, expiresAt: now + 30_000 });
      return null;
    }
    const preview: OgArticlePreview = {
      slug,
      title,
      summary,
      body,
      category,
      coverImageUrl: sanitizeArticleCoverUrl(coverRaw),
      sourceName: sourceName || undefined,
      publishedAtMs: Number.isFinite(publishedAtMs) && publishedAtMs > 0 ? publishedAtMs : Date.now(),
    };
    if (ogArticleCache.size > 200) ogArticleCache.clear();
    ogArticleCache.set(slug, { value: preview, expiresAt: now + 60_000 });
    return preview;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let sitemapCache: { items: FeedArticleItem[]; expiresAt: number } | null = null;
async function listPublishedArticlesForFeeds(): Promise<FeedArticleItem[]> {
  const now = Date.now();
  if (sitemapCache && sitemapCache.expiresAt > now) {
    return sitemapCache.items;
  }
  const map = new Map<string, FeedArticleItem>();
  for (const seed of CURATED_SEED_ARTICLES) {
    map.set(seed.slug, {
      slug: seed.slug,
      title: seed.title,
      summary: seed.summary,
      category: seed.category,
      coverImageUrl: seed.coverImageUrl,
      publishedAtMs: seed.publishedAtMs,
      sourceName: seed.sourceName,
    });
  }
  if (FIREBASE_PROJECT_ID && FIREBASE_DATABASE_ID) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    try {
      const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        FIREBASE_PROJECT_ID
      )}/databases/${encodeURIComponent(
        FIREBASE_DATABASE_ID
      )}/documents/articles?pageSize=100`;
      const resp = await fetch(endpoint, { signal: controller.signal });
      if (resp.ok) {
        const json = (await resp.json()) as {
          documents?: Array<{
            name?: string;
            fields?: Record<string, { stringValue?: string; integerValue?: string }>;
          }>;
        };
        for (const docItem of json.documents || []) {
          const fields = docItem.fields || {};
          if (fields.status?.stringValue !== 'published') continue;
          const slug = (fields.slug?.stringValue || '').trim().toLowerCase();
          const title = (fields.title?.stringValue || '').trim().slice(0, 120);
          const summary = (fields.summary?.stringValue || '').trim().slice(0, 280);
          if (!slug || !title || !summary) continue;
          const ms = Number(fields.publishedAtMs?.integerValue || Date.now());
          map.set(slug, {
            slug,
            title,
            summary,
            category: sanitizeArticleCategory(fields.category?.stringValue),
            coverImageUrl: sanitizeArticleCoverUrl(
              fields.coverImageUrl?.stringValue || DEFAULT_ARTICLE_COVER
            ),
            publishedAtMs: Number.isFinite(ms) && ms > 0 ? ms : Date.now(),
            sourceName: (fields.sourceName?.stringValue || '').trim().slice(0, 60) || undefined,
          });
        }
      }
    } catch {
      // Gunakan seed articles bila Firestore REST sedang lambat/offline
    } finally {
      clearTimeout(timer);
    }
  }
  for (const autoArt of getAutoNewsPublicArticles()) {
    if (!map.has(autoArt.slug)) {
      map.set(autoArt.slug, {
        slug: autoArt.slug,
        title: autoArt.title,
        summary: autoArt.summary,
        category: autoArt.category,
        coverImageUrl: autoArt.coverImageUrl,
        publishedAtMs: autoArt.publishedAtMs,
        sourceName: autoArt.sourceName,
      });
    }
  }
  const items = Array.from(map.values()).sort((a, b) => b.publishedAtMs - a.publishedAtMs);
  sitemapCache = { items, expiresAt: now + 5 * 60_000 };
  return items;
}

function invalidateArticleCaches(): void {
  sitemapCache = null;
  ogArticleCache.clear();
}

async function collectExistingArticlesForDedupe(): Promise<ArticleRecord[]> {
  const map = new Map<string, ArticleRecord>();
  for (const seed of CURATED_SEED_ARTICLES) {
    map.set(seed.slug, seed);
  }
  if (FIREBASE_PROJECT_ID && FIREBASE_DATABASE_ID) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
      const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        FIREBASE_PROJECT_ID
      )}/databases/${encodeURIComponent(
        FIREBASE_DATABASE_ID
      )}/documents/articles?pageSize=100`;
      const resp = await fetch(endpoint, { signal: controller.signal });
      if (resp.ok) {
        const json = (await resp.json()) as {
          documents?: Array<{
            fields?: Record<string, { stringValue?: string; integerValue?: string }>;
          }>;
        };
        for (const docItem of json.documents || []) {
          const fields = docItem.fields || {};
          const slug = (fields.slug?.stringValue || '').trim().toLowerCase();
          const title = (fields.title?.stringValue || '').trim().slice(0, 120);
          if (!slug || !title) continue;
          map.set(slug, {
            slug,
            title,
            summary: (fields.summary?.stringValue || '').trim().slice(0, 280),
            body: '',
            category: sanitizeArticleCategory(fields.category?.stringValue),
            status: fields.status?.stringValue === 'published' ? 'published' : 'draft',
            coverImageUrl: sanitizeArticleCoverUrl(
              fields.coverImageUrl?.stringValue || DEFAULT_ARTICLE_COVER
            ),
            sourceName: (fields.sourceName?.stringValue || '').trim().slice(0, 60) || undefined,
            sourceUrl: (fields.sourceUrl?.stringValue || '').trim().slice(0, 300) || undefined,
            publishedAtMs: Number(fields.publishedAtMs?.integerValue || Date.now()),
          });
        }
      }
    } catch {
      // Abaikan gangguan sementara Firestore REST saat dedupe
    } finally {
      clearTimeout(timer);
    }
  }
  return Array.from(map.values());
}

async function injectSocialMetaIntoHtml(
  html: string,
  origin: string,
  reqPath: string,
  query: Record<string, unknown>
): Promise<string> {
  const gameTitle = store.config.branding.gameTitle || 'TerMuWo: Termul vs. Terwo';
  const maxWaves = store.config.gameplay.maxWaves || 15;
  const articleSlug = parseArticleSlugFromLocation(reqPath, query);
  const legalSlug = !articleSlug ? parseLegalSlugFromPath(reqPath) : null;
  let metaTitle = '';
  let metaDesc = '';
  let metaCanonical = '';
  let metaOgUrl = '';
  let metaImageUrl = '';
  let metaImageType = 'image/jpeg';
  let metaImageAlt = '';
  let ogType = 'website';
  let newsJsonLd = '';
  let extraArticleMeta = '';
  let noscriptHtml = '';

  if (articleSlug) {
    const cloudArticle = await fetchPublishedArticleForOg(articleSlug);
    const autoArticle = cloudArticle ? null : getAutoNewsPublicBySlug(articleSlug);
    const seedArticle = cloudArticle || autoArticle ? null : findSeedArticleBySlug(articleSlug);
    const fallbackArticle = autoArticle || seedArticle;
    const article = cloudArticle || (fallbackArticle
      ? {
          slug: fallbackArticle.slug,
          title: fallbackArticle.title,
          summary: fallbackArticle.summary,
          body: fallbackArticle.body,
          category: fallbackArticle.category,
          coverImageUrl: fallbackArticle.coverImageUrl,
          sourceName: fallbackArticle.sourceName,
          publishedAtMs: fallbackArticle.publishedAtMs,
        }
      : null);
    if (article) {
      const shareUrl = buildArticleShareUrl(origin, article.slug);
      const sectionLabel = ARTICLE_CATEGORY_LABEL[article.category] || 'Kabar';
      metaTitle = `${article.title} | ${NEWS_BRAND_NAME}`;
      metaDesc = article.summary;
      metaCanonical = shareUrl;
      metaOgUrl = shareUrl;
      metaImageUrl = resolveArticleOgImageUrl(article.coverImageUrl, origin);
      metaImageType = getOgImageMimeType(metaImageUrl);
      metaImageAlt = article.title;
      ogType = 'article';
      const isoDate = formatIsoDate(article.publishedAtMs);
      extraArticleMeta = [
        `<meta property="article:published_time" content="${escapeHtmlAttr(isoDate)}" />`,
        `<meta property="article:modified_time" content="${escapeHtmlAttr(isoDate)}" />`,
        `<meta property="article:section" content="${escapeHtmlAttr(sectionLabel)}" />`,
      ].join('\n    ');
      newsJsonLd = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: article.title,
        description: article.summary,
        articleSection: sectionLabel,
        isAccessibleForFree: true,
        image: [metaImageUrl],
        datePublished: isoDate,
        dateModified: isoDate,
        inLanguage: 'id',
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': shareUrl,
        },
        author: {
          '@type': 'Organization',
          name: `Redaksi ${NEWS_BRAND_NAME}`,
          url: `${origin}/tentang`,
        },
        publisher: {
          '@type': 'Organization',
          name: NEWS_BRAND_NAME,
          url: `${origin}/`,
          logo: {
            '@type': 'ImageObject',
            url: `${origin}/pwa-512x512.png`,
          },
        },
      }).replace(/</g, '\\u003c');

      const paragraphs = splitArticleParagraphs(article.body || '').map(
        (p) => `<p>${escapeHtmlAttr(p)}</p>`
      );
      noscriptHtml = `<noscript><article><h1>${escapeHtmlAttr(article.title)}</h1><p>${escapeHtmlAttr(article.summary)}</p>${paragraphs.join('')}<p><a href="${escapeHtmlAttr(origin)}/">Kembali ke Beranda ${escapeHtmlAttr(NEWS_BRAND_NAME)}</a></p></article></noscript>`;
    }
  } else if (legalSlug) {
    const page = LEGAL_PAGE_MAP[legalSlug];
    const pageUrl = `${origin}/${page.slug}`;
    metaTitle = `${page.title} | ${NEWS_BRAND_NAME}`;
    metaDesc = page.description;
    metaCanonical = pageUrl;
    metaOgUrl = pageUrl;
    metaImageUrl = `${origin}/og-banner.jpg`;
    metaImageType = 'image/jpeg';
  }

  if (!metaTitle) {
    const challenge = parseChallengeFromSearch(query, maxWaves);
    const meta = buildDynamicOgMeta(origin, challenge, gameTitle, maxWaves);
    metaTitle = challenge ? meta.title : NEWS_SEO_TITLE;
    metaDesc = challenge ? meta.description : NEWS_SEO_DESCRIPTION;
    metaCanonical = meta.canonicalUrl;
    metaOgUrl = meta.ogUrl;
    metaImageUrl = meta.imageUrl;
    metaImageType = getOgImageMimeType(metaImageUrl);
  }

  const safeTitle = escapeHtmlAttr(metaTitle);
  const safeDesc = escapeHtmlAttr(metaDesc);
  const safeCanonical = escapeHtmlAttr(metaCanonical);
  const safeOgUrl = escapeHtmlAttr(metaOgUrl);
  const safeImageUrl = escapeHtmlAttr(metaImageUrl);
  const safeImageType = escapeHtmlAttr(metaImageType);
  const safeImageAlt = escapeHtmlAttr(metaImageAlt);

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${ogType}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+id="canonical-link"[^>]*\/?>/i,
      `<link rel="canonical" id="canonical-link" href="${safeCanonical}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+id="og-url-meta"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" id="og-url-meta" content="${safeOgUrl}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+id="og-image-meta"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image" id="og-image-meta" content="${safeImageUrl}" />`
    )
    .replace(
      /<meta\s+property="og:image:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image:type" content="${safeImageType}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+id="twitter-image-meta"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:image" id="twitter-image-meta" content="${safeImageUrl}" />`
    );

  if (safeImageAlt) {
    updated = updated
      .replace(
        /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:image:alt" content="${safeImageAlt}" />`
      )
      .replace(
        /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="twitter:image:alt" content="${safeImageAlt}" />`
      );
  }

  if (extraArticleMeta) {
    updated = updated.replace('</head>', `    ${extraArticleMeta}\n  </head>`);
  }

  if (newsJsonLd) {
    updated = updated.replace(
      /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script type="application/ld+json">${newsJsonLd}</script>`
    );
  }

  if (noscriptHtml) {
    updated = updated.replace('<div id="root"></div>', `<div id="root"></div>\n    ${noscriptHtml}`);
  }

  return updated;
}

  // Header keamanan ringan untuk iframe preview & browser
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Dynamic absolute SEO endpoints (dibutuhkan Google Search Console, Google News & AdSense)
  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveRequestOrigin(req);
    const homeLastmod = (store.config.updatedAt || new Date().toISOString()).slice(0, 10);
    void listPublishedArticlesForFeeds()
      .then((articleItems) => {
        const urls: string[] = [
          `  <url>\n    <loc>${escapeXmlText(origin)}/</loc>\n    <lastmod>${escapeXmlText(homeLastmod)}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
          ...articleItems.map((item) => {
            const loc = escapeXmlText(buildArticleShareUrl(origin, item.slug));
            const lastmod = escapeXmlText(formatIsoDate(item.publishedAtMs).slice(0, 10));
            const imgUrl = escapeXmlText(resolveArticleOgImageUrl(item.coverImageUrl, origin));
            const imgTitle = escapeXmlText(item.title);
            return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n    <image:image>\n      <image:loc>${imgUrl}</image:loc>\n      <image:title>${imgTitle}</image:title>\n    </image:image>\n  </url>`;
          }),
          ...LEGAL_PAGES.map(
            (page) =>
              `  <url>\n    <loc>${escapeXmlText(origin)}/${escapeXmlText(page.slug)}</loc>\n    <lastmod>2026-12-22</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.4</priority>\n  </url>`
          ),
        ];
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=1800');
        res.send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`
        );
      })
      .catch(() => {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${escapeXmlText(origin)}/</loc>\n    <lastmod>${escapeXmlText(homeLastmod)}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
        );
      });
  });

  app.get('/sitemap-news.xml', (req, res) => {
    const origin = resolveRequestOrigin(req);
    const pubName = NEWS_BRAND_NAME;
    void listPublishedArticlesForFeeds()
      .then((items) => {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=900');
        res.send(buildGoogleNewsSitemapXml(origin, pubName, items));
      })
      .catch(() => {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.send(buildGoogleNewsSitemapXml(origin, pubName, []));
      });
  });

  app.get('/rss.xml', (req, res) => {
    const origin = resolveRequestOrigin(req);
    const title = `${NEWS_BRAND_NAME} — Berita Politik Viral & Kabar Nasional`;
    const desc = NEWS_SEO_DESCRIPTION;
    void listPublishedArticlesForFeeds()
      .then((items) => {
        res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=900');
        res.send(buildRssFeedXml(origin, title, desc, items));
      })
      .catch(() => {
        res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
        res.send(buildRssFeedXml(origin, title, desc, []));
      });
  });

  app.get('/robots.txt', (req, res) => {
    const origin = resolveRequestOrigin(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\nSitemap: ${origin}/sitemap-news.xml\n`
    );
  });

  app.get('/ads.txt', (_req, res) => {
    const adsTxtPath = path.join(__dirname, 'public', 'ads.txt');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (fs.existsSync(adsTxtPath)) {
      res.send(fs.readFileSync(adsTxtPath, 'utf8'));
      return;
    }
    res.send('# ads.txt - TerMuWo: Termul vs. Terwo\n');
  });

  // Public runtime configuration
  app.get('/api/config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ config: store.config });
  });

  // Public anonymized visitor & gameplay analytics collector (tanpa PII / IP)
  app.post('/api/analytics/event', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    if (!/^sess_[a-zA-Z0-9_-]{8,64}$/.test(sessionId)) {
      res.status(400).json({ error: 'ID sesi analitik tidak valid.' });
      return;
    }

    const nowMs = Date.now();
    const rawDevice = body.deviceType;
    const deviceType: PlayerDeviceType =
      rawDevice === 'smartphone' || rawDevice === 'tablet' || rawDevice === 'desktop'
        ? rawDevice
        : 'desktop';

    const geo = extractProxyGeo(req, body.timezone);
    const enteredName = Boolean(body.enteredName);
    const startedGame = Boolean(body.startedGame);
    const completedGame = Boolean(body.completedGame);
    const gamesPlayedCount = Math.max(0, Math.min(1000, Math.round(Number(body.gamesPlayedCount || 0))));
    const gamesWonCount = Math.max(0, Math.min(gamesPlayedCount, Math.round(Number(body.gamesWonCount || 0))));
    const gamesLostCount = Math.max(0, Math.min(gamesPlayedCount, Math.round(Number(body.gamesLostCount || 0))));
    const playDurationSec = Math.max(0, Math.min(86400, Math.round(Number(body.playDurationSec || 0))));
    const siteDurationSec = Math.max(0, Math.min(86400, Math.round(Number(body.siteDurationSec || 0))));

    const incomingRec: AnalyticsSessionRecord = {
      sessionId,
      dateKey: getJakartaDateKey(nowMs),
      startedAtMs: nowMs,
      lastSeenAtMs: nowMs,
      stage: completedGame
        ? 'completed'
        : startedGame
        ? 'playing'
        : enteredName
        ? 'name_input'
        : 'frontpage_only',
      enteredName,
      startedGame,
      completedGame,
      gamesPlayedCount,
      gamesWonCount,
      gamesLostCount,
      playDurationSec,
      siteDurationSec,
      deviceType,
      ...geo,
    };

    analyticsSessions = mergeAnalyticsSessionLists(analyticsSessions, [incomingRec]).slice(
      0,
      MAX_ANALYTICS_SESSIONS
    );
    activePresenceMap.set(sessionId, nowMs);
    if (activePresenceMap.size > 5000) {
      pruneActivePresence(nowMs);
    }
    scheduleAnalyticsSave();

    res.json({ ok: true, geo });
  });

  // Statistik agregat publik (hanya angka total tanpa PII/ID sesi/IP)
  app.get('/api/stats/public', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=15');
    res.json(computePublicVisitorStats());
  });

  // Status admin login / setup pertama kali
  app.get('/api/admin/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const configured = Boolean(store.adminCredential || hasEnvAdminPassword());
    res.json({
      needsSetup: !configured,
      hasEnvPassword: hasEnvAdminPassword(),
      hasCustomCredential: Boolean(store.adminCredential),
      usernameHint: store.adminCredential?.username || getEnvAdminUsername(),
      ownerGoogleEmail: ADMIN_GOOGLE_OWNER_EMAIL,
    });
  });

  // Aktivasi kredensial admin pertama kali (hanya jika belum ada password di env/store)
  app.post('/api/admin/setup', checkAuthRateLimit, (req, res) => {
    if (store.adminCredential || hasEnvAdminPassword()) {
      res.status(409).json({
        error: 'Akun admin sudah diaktifkan sebelumnya. Silakan login atau gunakan Reset Password.',
      });
      return;
    }
    const username = validateUsernameFormat(req.body?.username || getEnvAdminUsername());
    const password = validatePasswordStrength(req.body?.password);
    if (!username) {
      res.status(400).json({ error: 'Username harus 3–32 karakter (huruf, angka, titik, atau garis bawah).' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Password minimal 6 karakter dan maksimal 128 karakter.' });
      return;
    }

    const { salt, hash } = hashPasswordScrypt(password);
    store.adminCredential = {
      username,
      salt,
      passwordHash: hash,
      updatedAt: new Date().toISOString(),
    };
    store.tokenEpoch += 1;
    saveStore();

    const session = issueSessionToken(username);
    res.json({
      ok: true,
      username,
      token: session.token,
      expiresAt: session.expiresAt,
      config: store.config,
    });
  });

  // Login admin
  app.post('/api/admin/login', checkAuthRateLimit, (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyAdminLogin(username, password)) {
      res.status(401).json({ error: 'Username atau password admin salah.' });
      return;
    }
    const canonicalUser = store.adminCredential?.username || getEnvAdminUsername();
    const session = issueSessionToken(canonicalUser);
    res.json({
      ok: true,
      username: canonicalUser,
      token: session.token,
      expiresAt: session.expiresAt,
      config: store.config,
    });
  });

  // Reset password saat sudah login (via Bearer) ATAU dengan memasukkan password lama
  app.post('/api/admin/reset-password', checkAuthRateLimit, (req, res) => {
    const authHeader = req.headers.authorization || '';
    const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader);
    const sessionPayload = bearerMatch ? verifySessionToken(bearerMatch[1].trim()) : null;

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const requestedUsername =
      validateUsernameFormat(req.body?.username) ||
      store.adminCredential?.username ||
      getEnvAdminUsername();

    if (!sessionPayload) {
      if (!currentPassword || !verifyAdminLogin(requestedUsername, currentPassword)) {
        res.status(401).json({
          error:
            'Verifikasi gagal. Masukkan password lama dengan benar atau reset lewat Verifikasi Google Pemilik.',
        });
        return;
      }
    }

    const newPassword = validatePasswordStrength(req.body?.newPassword);
    if (!newPassword) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }

    const finalUsername = sessionPayload ? sessionPayload.sub : requestedUsername;
    const { salt, hash } = hashPasswordScrypt(newPassword);
    store.adminCredential = {
      username: finalUsername,
      salt,
      passwordHash: hash,
      updatedAt: new Date().toISOString(),
    };
    store.tokenEpoch += 1;
    saveStore();

    const session = issueSessionToken(finalUsername);
    res.json({
      ok: true,
      username: finalUsername,
      token: session.token,
      expiresAt: session.expiresAt,
      message: 'Password admin berhasil diperbarui & diamankan dengan enkripsi scrypt.',
    });
  });

  // Reset password lewat verifikasi akun Google owner (latiefix@gmail.com) jika lupa password
  app.post('/api/admin/reset-password-google', checkAuthRateLimit, async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const newPassword = validatePasswordStrength(req.body?.newPassword);
    const nextUsername =
      validateUsernameFormat(req.body?.username) ||
      store.adminCredential?.username ||
      getEnvAdminUsername();

    if (!idToken) {
      res.status(400).json({ error: 'Token verifikasi Google diperlukan.' });
      return;
    }
    if (!newPassword) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }

    try {
      await verifyFirebaseOwnerIdToken(idToken);
      const { salt, hash } = hashPasswordScrypt(newPassword);
      store.adminCredential = {
        username: nextUsername,
        salt,
        passwordHash: hash,
        updatedAt: new Date().toISOString(),
      };
      store.tokenEpoch += 1;
      saveStore();

      const session = issueSessionToken(nextUsername);
      res.json({
        ok: true,
        username: nextUsername,
        token: session.token,
        expiresAt: session.expiresAt,
        message: 'Akun Google terverifikasi. Password admin berhasil direset!',
      });
    } catch (err) {
      res.status(403).json({
        error: err instanceof Error ? err.message : 'Verifikasi Google gagal.',
      });
    }
  });

  // Ambil state lengkap admin (dilindungi Bearer token)
  app.get('/api/admin/state', requireAdminAuth, (req, res) => {
    const adminUser = (req as Request & { adminUser?: string }).adminUser || getEnvAdminUsername();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      username: adminUser,
      authMode: store.adminCredential ? 'scrypt-store' : 'env',
      config: store.config,
    });
  });

  // Perbarui konfigurasi game/iklan/maintenance/daftar nama terlarang
  app.put('/api/admin/config', requireAdminAuth, (req, res) => {
    const incomingConfig = req.body?.config ?? req.body;
    const merged = sanitizeRuntimeConfig(
      {
        ...store.config,
        ...(incomingConfig && typeof incomingConfig === 'object' ? incomingConfig : {}),
        branding: {
          ...store.config.branding,
          ...(incomingConfig?.branding && typeof incomingConfig.branding === 'object'
            ? incomingConfig.branding
            : {}),
        },
        ads: {
          ...store.config.ads,
          ...(incomingConfig?.ads && typeof incomingConfig.ads === 'object'
            ? incomingConfig.ads
            : {}),
        },
        gameplay: {
          ...store.config.gameplay,
          ...(incomingConfig?.gameplay && typeof incomingConfig.gameplay === 'object'
            ? incomingConfig.gameplay
            : {}),
        },
        tracking: {
          ...store.config.tracking,
          ...(incomingConfig?.tracking && typeof incomingConfig.tracking === 'object'
            ? incomingConfig.tracking
            : {}),
        },
        configVersion: store.config.configVersion + 1,
        updatedAt: new Date().toISOString(),
      },
      DEFAULT_RUNTIME_CONFIG
    );
    store.config = merged;
    saveStore();
    res.json({ ok: true, config: store.config });
  });

  // Reset total semua skor via epoch (memaksa seluruh klien & tampilan leaderboard bersih dari 0)
  app.post('/api/admin/reset-scores', requireAdminAuth, (_req, res) => {
    store.config = sanitizeRuntimeConfig(
      {
        ...store.config,
        leaderboardResetEpoch: Date.now(),
        hiddenLeaderboardIds: [],
        configVersion: store.config.configVersion + 1,
        updatedAt: new Date().toISOString(),
      },
      DEFAULT_RUNTIME_CONFIG
    );
    saveStore();
    res.json({ ok: true, config: store.config });
  });

  // Sembunyikan/hapus satu entri skor pemain tertentu dari tampilan publik & ranking
  app.post('/api/admin/hide-score', requireAdminAuth, (req, res) => {
    const docId = typeof req.body?.docId === 'string' ? req.body.docId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(docId)) {
      res.status(400).json({ error: 'ID skor tidak valid.' });
      return;
    }
    const nextHidden = Array.from(new Set([...store.config.hiddenLeaderboardIds, docId])).slice(-500);
    store.config = sanitizeRuntimeConfig(
      {
        ...store.config,
        hiddenLeaderboardIds: nextHidden,
        configVersion: store.config.configVersion + 1,
        updatedAt: new Date().toISOString(),
      },
      DEFAULT_RUNTIME_CONFIG
    );
    saveStore();
    res.json({ ok: true, config: store.config });
  });

  // Pulihkan satu entri skor pemain yang sebelumnya disembunyikan admin
  app.post('/api/admin/unhide-score', requireAdminAuth, (req, res) => {
    const docId = typeof req.body?.docId === 'string' ? req.body.docId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(docId)) {
      res.status(400).json({ error: 'ID skor tidak valid.' });
      return;
    }
    const nextHidden = store.config.hiddenLeaderboardIds.filter((id) => id !== docId);
    store.config = sanitizeRuntimeConfig(
      {
        ...store.config,
        hiddenLeaderboardIds: nextHidden,
        configVersion: store.config.configVersion + 1,
        updatedAt: new Date().toISOString(),
      },
      DEFAULT_RUNTIME_CONFIG
    );
    saveStore();
    res.json({ ok: true, config: store.config });
  });

  app.get('/api/admin/analytics', requireAdminAuth, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawRange = typeof req.query.range === 'string' ? req.query.range : 'all';
    const range: AnalyticsRangePreset =
      rawRange === 'today' ||
      rawRange === '7d' ||
      rawRange === '30d' ||
      rawRange === '90d' ||
      rawRange === 'custom'
        ? rawRange
        : 'all';
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const summary = aggregateAnalyticsSessions(analyticsSessions, range, from, to);
    res.json({
      ok: true,
      summary,
      sessions: analyticsSessions.slice(0, 2000),
    });
  });

  // Sinkronkan agregat angka pengunjung historis dari dashboard admin (Firestore + server)
  app.post('/api/admin/stats/sync-baseline', requireAdminAuth, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const todayKey = getJakartaDateKey();
    const rawDateKey =
      typeof body.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)
        ? body.dateKey
        : todayKey;
    const clampInt = (v: unknown) =>
      Number.isFinite(Number(v)) ? Math.max(0, Math.min(10_000_000, Math.floor(Number(v)))) : 0;

    const incomingToday = clampInt(body.todayVisitors);
    const incomingYesterday = clampInt(body.yesterdayVisitors);
    const incomingTotal = clampInt(body.totalVisitors);
    const prev = store.statsBaseline;
    const prevSameDay = prev && prev.dateKey === rawDateKey;

    store.statsBaseline = {
      dateKey: rawDateKey,
      todayVisitors: prevSameDay ? Math.max(prev.todayVisitors, incomingToday) : incomingToday,
      yesterdayVisitors: prevSameDay
        ? Math.max(prev.yesterdayVisitors, incomingYesterday)
        : incomingYesterday,
      totalVisitors: Math.max(prev?.totalVisitors || 0, incomingTotal),
      updatedAtMs: Date.now(),
    };
    saveStore();
    res.json({ ok: true, stats: computePublicVisitorStats() });
  });

  app.post('/api/admin/analytics/reset', requireAdminAuth, (_req, res) => {
    analyticsSessions = [];
    activePresenceMap.clear();
    store.statsBaseline = null;
    saveStore();
    flushAnalyticsToDisk();
    res.json({ ok: true });
  });

  // Public auto-updated news feeds (hanya artikel published, tanpa data sensitif)
  app.get('/api/auto-news', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({ articles: getAutoNewsPublicArticles() });
  });

  app.get('/api/auto-news/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const found = getAutoNewsPublicBySlug(slug);
    if (!found) {
      res.status(404).json({ error: 'Artikel tidak ditemukan.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({ article: found });
  });

  // External Cron endpoint (untuk Cloud Scheduler / GitHub Actions Cron saat scale-to-zero)
  app.post('/api/cron/auto-news', async (req, res) => {
    const configuredSecret = process.env.AUTO_NEWS_CRON_SECRET?.trim() || '';
    if (!configuredSecret) {
      res.status(503).json({
        error: 'AUTO_NEWS_CRON_SECRET belum dikonfigurasi di environment server.',
      });
      return;
    }
    const provided = String(req.headers['x-cron-secret'] || '').trim();
    if (!provided || !timingSafeTextEqual(provided, configuredSecret)) {
      res.status(401).json({ error: 'Kunci cron tidak valid.' });
      return;
    }
    const existing = await collectExistingArticlesForDedupe();
    const result = await runAutoNewsCycle({
      reason: 'cron',
      existingArticles: existing,
      force: false,
    });
    if (result.article) invalidateArticleCaches();
    res.status(result.ok ? 200 : 500).json(result);
  });

  // Admin Auto-Update Redaksi endpoints (dilindungi Bearer token admin)
  app.get('/api/admin/auto-news/state', requireAdminAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getAutoNewsAdminState());
  });

  app.put('/api/admin/auto-news/config', requireAdminAuth, (req, res) => {
    const config = updateAutoNewsConfig(req.body?.config ?? req.body);
    res.json({ ok: true, config, state: getAutoNewsAdminState() });
  });

  app.post('/api/admin/auto-news/run-now', requireAdminAuth, async (_req, res) => {
    const existing = await collectExistingArticlesForDedupe();
    const result = await runAutoNewsCycle({
      reason: 'manual',
      existingArticles: existing,
      force: true,
    });
    if (result.article) invalidateArticleCaches();
    res.status(result.ok ? 200 : 400).json({ ...result, state: getAutoNewsAdminState() });
  });

  app.post('/api/admin/auto-news/:slug/status', requireAdminAuth, (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const nextStatus = req.body?.status === 'published' ? 'published' : 'draft';
    const updated = setAutoNewsArticleStatus(slug, nextStatus);
    if (!updated) {
      res.status(404).json({ error: 'Artikel otomatis tidak ditemukan.' });
      return;
    }
    invalidateArticleCaches();
    res.json({ ok: true, article: updated, state: getAutoNewsAdminState() });
  });

  app.post('/api/admin/auto-news/:slug/mark-synced', requireAdminAuth, (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const ok = markAutoNewsArticleSynced(slug);
    if (!ok) {
      res.status(404).json({ error: 'Artikel otomatis tidak ditemukan.' });
      return;
    }
    res.json({ ok: true, state: getAutoNewsAdminState() });
  });

  app.delete('/api/admin/auto-news/:slug', requireAdminAuth, (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const removed = deleteAutoNewsArticle(slug);
    if (!removed) {
      res.status(404).json({ error: 'Artikel otomatis tidak ditemukan.' });
      return;
    }
    invalidateArticleCaches();
    res.json({ ok: true, state: getAutoNewsAdminState() });
  });

  app.post('/api/admin/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // Penjadwal ringan otomatis (dicek 45 dtk setelah boot & tiap 10 mnt, patuh kuota & jeda WIB)
  const runScheduledTick = async () => {
    try {
      const existing = await collectExistingArticlesForDedupe();
      const result = await runAutoNewsCycle({
        reason: 'schedule',
        existingArticles: existing,
        force: false,
      });
      if (result.article) {
        invalidateArticleCaches();
        console.log(`[auto-news] ${result.message}`);
      }
    } catch {
      // Non-fatal: coba kembali pada siklus berikutnya
    }
  };
  const bootTimer = setTimeout(() => {
    void runScheduledTick();
  }, 45_000);
  bootTimer.unref?.();
  const intervalTimer = setInterval(() => {
    void runScheduledTick();
  }, 10 * 60 * 1000);
  intervalTimer.unref?.();

  // Vite middleware di dev atau static bundle di prod
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        allowedHosts: true,
        ...(disableHmr ? {} : { ws: { server: httpServer } }),
        hmr: disableHmr ? false : true,
      },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (
        req.method !== 'GET' ||
        req.path.startsWith('/api/') ||
        req.path.startsWith('/@') ||
        req.path.startsWith('/src/') ||
        req.path.startsWith('/node_modules/') ||
        (req.path !== '/' && path.extname(req.path) !== '')
      ) {
        next();
        return;
      }
      const indexPath = path.join(__dirname, 'index.html');
      if (!fs.existsSync(indexPath)) {
        next();
        return;
      }
      const rawHtml = fs.readFileSync(indexPath, 'utf8');
      void vite
        .transformIndexHtml(req.originalUrl, rawHtml)
        .then(async (transformed) => {
          const origin = resolveRequestOrigin(req);
          const withMeta = await injectSocialMetaIntoHtml(
            transformed,
            origin,
            req.path,
            req.query as Record<string, unknown>
          );
          res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(withMeta);
        })
        .catch(next);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    const setNoCacheHeaders = (res: Response): void => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    };
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (
            normalized.endsWith('/index.html') ||
            normalized.endsWith('/sw.js') ||
            /\/workbox-[^/]+\.js$/.test(normalized) ||
            normalized.endsWith('/manifest.webmanifest')
          ) {
            setNoCacheHeaders(res);
          } else if (normalized.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        setNoCacheHeaders(res);
        const rawHtml = fs.readFileSync(indexHtml, 'utf8');
        const origin = resolveRequestOrigin(req);
        void injectSocialMetaIntoHtml(
          rawHtml,
          origin,
          req.path,
          req.query as Record<string, unknown>
        )
          .then((withMeta) => {
            res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(withMeta);
          })
          .catch(next);
      } else {
        res.status(404).send('Build dist/index.html belum ditemukan.');
      }
    });
  }

  return httpServer;
}

void createAppServer().then((httpServer) => {
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TerMuWo: Termul vs. Terwo server aktif di http://0.0.0.0:${PORT}`);
  });
});
