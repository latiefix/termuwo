import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  DEFAULT_FORBIDDEN_NAMES,
  DEFAULT_RUNTIME_CONFIG,
  sanitizeRuntimeConfig,
  type AppRuntimeConfig,
} from './game/config';
import { detectPlayerDeviceType, isForbiddenGuardName, sanitizeGuardName } from './game/rules';
import {
  getGuestCloudDocId,
  loadPendingCloudRuns,
  removePendingCloudRun,
} from './game/storage';
import type { AnalyticsSessionRecord } from './game/analytics';
import {
  DEFAULT_ARTICLE_COVER,
  isValidArticleSlug,
  normalizeViewCount,
  sanitizeArticleCategory,
  sanitizeArticleCoverUrl,
  sanitizeArticleHttpsUrl,
  sanitizeArticleStatus,
  validateArticleDraft,
  type ArticleCategory,
  type ArticleRecord,
  type ArticleStatus,
} from './game/articles';
import type { GameRunSummary, LeaderboardEntry, PlayerDeviceType } from './game/types';

export const CLOUD_LEADERBOARD_COLLECTION = 'leaderboard_v4';
const LEGACY_LEADERBOARD_COLLECTIONS = ['leaderboard_v2', 'leaderboard_v3'];
const APP_CONFIG_COLLECTION = 'app_config';
const APP_CONFIG_DOC_ID = 'public_settings';
const ANALYTICS_COLLECTION = 'analytics_sessions';
export const ARTICLES_COLLECTION = 'articles';
export const ARTICLE_VIEWS_COLLECTION = 'article_views';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

function createDbInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createDbInstance();

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    } else if (error instanceof Error && import.meta.env.DEV) {
      console.warn('Firestore connection probe note:', error.message);
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function formatTimestamp(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  return '';
}

export async function signInAdminWithGoogle(): Promise<{ user: User; idToken: string }> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken(true);
  return { user: cred.user, idToken };
}

export async function signOutAdminGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeAdminAuth(onUser: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, onUser);
}

function isTransientCloudError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    raw.includes('offline') ||
    raw.includes('network') ||
    raw.includes('unavailable') ||
    raw.includes('deadline-exceeded') ||
    raw.includes('failed to fetch') ||
    raw.includes('resource-exhausted') ||
    raw.includes('aborted')
  );
}

function mapLeaderboardSnapshot(snapshot: QuerySnapshot): LeaderboardEntry[] {
  return snapshot.docs.map((d) => {
    const data = d.data();
    const gamesPlayed = Number(data.gamesPlayed || 1);
    const gamesWon = Number(data.gamesWon || 0);
    const gamesLost =
      typeof data.gamesLost === 'number'
        ? Math.max(0, Number(data.gamesLost))
        : Math.max(0, gamesPlayed - gamesWon);
    const rawDevice = data.deviceType;
    const deviceType: PlayerDeviceType | undefined =
      rawDevice === 'smartphone' || rawDevice === 'tablet' || rawDevice === 'desktop'
        ? rawDevice
        : undefined;
    return {
      id: d.id,
      guardName: sanitizeGuardName(String(data.guardName || 'Penjaga')) || 'Penjaga',
      bestScore: Number(data.bestScore || 0),
      totalScore: Number(data.totalScore || 0),
      gamesPlayed,
      gamesWon,
      gamesLost,
      deviceType,
      bestWave: Number(data.bestWave || 1),
      lastScore: Number(data.lastScore || 0),
      lastWon: Boolean(data.lastWon),
      lastWave: Number(data.lastWave || 1),
      updatedAt: formatTimestamp(data.updatedAt),
      isCloud: true,
    };
  });
}

export async function recordGameRunToCloud(
  run: GameRunSummary,
  forbiddenNames: readonly string[] = DEFAULT_FORBIDDEN_NAMES
): Promise<string> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('the client is offline');
  }

  const cleanName = sanitizeGuardName(run.guardName || 'Penjaga');
  if (isForbiddenGuardName(cleanName, forbiddenNames)) {
    throw new Error('Nama penjaga masuk daftar blokir admin.');
  }
  const guardName = cleanName.length >= 2 ? cleanName : 'Penjaga';

  const sunPoints = clampInt(run.breakdown?.sunPoints ?? 0, 0, 200000);
  const enemyPoints = clampInt(run.breakdown?.enemyPoints ?? 0, 0, 1000000);
  const wavePoints = clampInt(run.breakdown?.wavePoints ?? 0, 0, 250000);
  const bonusPoints = clampInt(run.breakdown?.bonusPoints ?? 0, 0, 200000);
  const totalRunScore = clampInt(
    Math.max(run.score || 0, sunPoints + enemyPoints + wavePoints + bonusPoints),
    0,
    2000000
  );
  const wave = clampInt(run.wave, 1, 25);

  const guestDocId = getGuestCloudDocId(guardName);
  const docPath = `${CLOUD_LEADERBOARD_COLLECTION}/${guestDocId}`;
  const leaderboardRef = doc(db, CLOUD_LEADERBOARD_COLLECTION, guestDocId);
  const deviceType: PlayerDeviceType = run.deviceType || detectPlayerDeviceType();

  try {
    await runTransaction(db, async (tx) => {
      const lbSnap = await tx.get(leaderboardRef);
      if (lbSnap.exists()) {
        const prev = lbSnap.data();
        const prevBest = clampInt(Number(prev.bestScore || 0), 0, 2000000);
        const prevTotal = clampInt(Number(prev.totalScore || 0), 0, 200000000);
        const prevGames = clampInt(Number(prev.gamesPlayed || 0), 0, 99999);
        const prevWon = clampInt(Number(prev.gamesWon || 0), 0, prevGames);
        const prevWave = clampInt(Number(prev.bestWave || 1), 1, 25);
        const nextGamesPlayed = prevGames + 1;
        const nextGamesWon = prevWon + (run.won ? 1 : 0);
        const nextGamesLost = Math.max(0, nextGamesPlayed - nextGamesWon);

        if (prevTotal + totalRunScore > 200000000) {
          throw new Error('Batas akumulasi skor tercapai.');
        }

        tx.update(leaderboardRef, {
          guardName,
          bestScore: Math.max(prevBest, totalRunScore),
          totalScore: prevTotal + totalRunScore,
          gamesPlayed: nextGamesPlayed,
          gamesWon: nextGamesWon,
          gamesLost: nextGamesLost,
          deviceType,
          bestWave: Math.max(prevWave, wave),
          lastScore: totalRunScore,
          lastWon: Boolean(run.won),
          lastWave: wave,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(leaderboardRef, {
          uid: guestDocId,
          guardName,
          bestScore: totalRunScore,
          totalScore: totalRunScore,
          gamesPlayed: 1,
          gamesWon: run.won ? 1 : 0,
          gamesLost: run.won ? 0 : 1,
          deviceType,
          bestWave: wave,
          lastScore: totalRunScore,
          lastWon: Boolean(run.won),
          lastWave: wave,
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
    return guestDocId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function flushPendingCloudRuns(
  forbiddenNames: readonly string[] = DEFAULT_FORBIDDEN_NAMES,
  onRunSynced?: (runId?: string) => void
): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  const pending = loadPendingCloudRuns();
  if (!pending.length) return 0;

  let syncedCount = 0;
  for (const run of pending) {
    if (isForbiddenGuardName(run.guardName || '', forbiddenNames)) {
      if (run.id) removePendingCloudRun(run.id);
      continue;
    }
    try {
      await recordGameRunToCloud(run, forbiddenNames);
      if (run.id) {
        removePendingCloudRun(run.id);
      }
      syncedCount += 1;
      onRunSynced?.(run.id);
    } catch (error) {
      if (isTransientCloudError(error)) {
        // Koneksi sedang bermasalah: hentikan sementara & coba lagi saat online
        break;
      }
      // Error permanen (mis. payload rusak / ditolak aturan): buang item macet agar antrean belakangnya tetap tersinkron
      console.warn('Menghapus antrean sinkronisasi skor yang ditolak:', run.id, error);
      if (run.id) {
        removePendingCloudRun(run.id);
      }
    }
  }
  return syncedCount;
}

export function subscribeGlobalLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = CLOUD_LEADERBOARD_COLLECTION;
  const q = query(
    collection(db, path),
    where('bestScore', '>=', 0),
    orderBy('bestScore', 'desc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      onData(mapLeaderboardSnapshot(snapshot));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  );
}

export function subscribeRecentLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = CLOUD_LEADERBOARD_COLLECTION;
  const q = query(
    collection(db, path),
    where('bestScore', '>=', 0),
    orderBy('updatedAt', 'desc'),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      onData(mapLeaderboardSnapshot(snapshot));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  );
}

export async function deleteCloudLeaderboardEntry(
  docId: string,
  collectionName: string = CLOUD_LEADERBOARD_COLLECTION
): Promise<void> {
  const docPath = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function wipeAllCloudScores(): Promise<number> {
  const targetCollections = [CLOUD_LEADERBOARD_COLLECTION, ...LEGACY_LEADERBOARD_COLLECTIONS];
  let deleted = 0;
  for (const colName of targetCollections) {
    try {
      const snap = await getDocs(collection(db, colName));
      for (const docSnap of snap.docs) {
        await deleteDoc(docSnap.ref);
        deleted += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colName);
    }
  }
  return deleted;
}

export function subscribePublicAppConfig(
  onConfig: (config: AppRuntimeConfig) => void
): Unsubscribe {
  const ref = doc(db, APP_CONFIG_COLLECTION, APP_CONFIG_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      onConfig(sanitizeRuntimeConfig(snap.data(), DEFAULT_RUNTIME_CONFIG));
    },
    () => {
      // Ignore transient permission/offline listener error on config
    }
  );
}

export async function saveAppConfigToFirestore(config: AppRuntimeConfig): Promise<void> {
  const sanitized = sanitizeRuntimeConfig(config, DEFAULT_RUNTIME_CONFIG);
  const path = `${APP_CONFIG_COLLECTION}/${APP_CONFIG_DOC_ID}`;
  try {
    await setDoc(doc(db, APP_CONFIG_COLLECTION, APP_CONFIG_DOC_ID), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

const createdCloudSessions = new Set<string>();

export async function syncAnalyticsSessionToCloud(
  session: AnalyticsSessionRecord
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (!/^sess_[a-zA-Z0-9_-]{8,64}$/.test(session.sessionId)) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(session.dateKey)) return;

  const docPath = `${ANALYTICS_COLLECTION}/${session.sessionId}`;
  const docRef = doc(db, ANALYTICS_COLLECTION, session.sessionId);

  const gamesPlayedCount = clampInt(session.gamesPlayedCount, 0, 1000);
  const gamesWonCount = clampInt(session.gamesWonCount, 0, gamesPlayedCount);
  const gamesLostCount = clampInt(session.gamesLostCount, 0, gamesPlayedCount);
  const startedAtMs = Math.max(1700000000000, Math.round(session.startedAtMs));
  const lastSeenAtMs = Math.max(startedAtMs, Math.round(session.lastSeenAtMs));

  const updateFields: Record<string, unknown> = {
    lastSeenAtMs,
    stage: session.stage,
    enteredName: Boolean(session.enteredName),
    startedGame: Boolean(session.startedGame),
    completedGame: Boolean(session.completedGame),
    gamesPlayedCount,
    gamesWonCount,
    gamesLostCount,
    playDurationSec: clampInt(session.playDurationSec, 0, 86400),
    siteDurationSec: clampInt(session.siteDurationSec, 0, 86400),
    deviceType: session.deviceType,
    timezoneRegion: (session.timezoneRegion || 'Tidak Diketahui').slice(0, 64),
    geoSource: session.geoSource === 'proxy_header' ? 'proxy_header' : 'timezone_only',
    updatedAt: serverTimestamp(),
  };

  if (session.regionCountry) {
    updateFields.regionCountry = session.regionCountry.slice(0, 8);
  }
  if (session.regionProvince) {
    updateFields.regionProvince = session.regionProvince.slice(0, 64);
  }
  if (session.regionCity) {
    updateFields.regionCity = session.regionCity.slice(0, 64);
  }

  try {
    if (createdCloudSessions.has(session.sessionId)) {
      await updateDoc(docRef, updateFields);
      return;
    }

    await setDoc(docRef, {
      sessionId: session.sessionId,
      dateKey: session.dateKey,
      startedAtMs,
      ...updateFields,
      createdAt: serverTimestamp(),
    });
    createdCloudSessions.add(session.sessionId);
  } catch (error) {
    // Jika ternyata dokumen sudah ada (mis. update setelah reconnect), coba updateDoc
    const msg = error instanceof Error ? error.message : String(error);
    if (!createdCloudSessions.has(session.sessionId) && msg.toLowerCase().includes('permission')) {
      try {
        await updateDoc(docRef, updateFields);
        createdCloudSessions.add(session.sessionId);
        return;
      } catch {
        // Abaikan agar analitik tidak mengganggu gameplay user
      }
    }
    if (import.meta.env.DEV) {
      console.debug('Analytics cloud sync skipped:', docPath);
    }
  }
}

export async function fetchCloudAnalyticsSessions(
  maxDocs = 1500
): Promise<AnalyticsSessionRecord[]> {
  const path = ANALYTICS_COLLECTION;
  try {
    const q = query(
      collection(db, ANALYTICS_COLLECTION),
      orderBy('lastSeenAtMs', 'desc'),
      limit(Math.max(1, Math.min(3000, maxDocs)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawDevice = data.deviceType;
      const deviceType: PlayerDeviceType =
        rawDevice === 'smartphone' || rawDevice === 'tablet' || rawDevice === 'desktop'
          ? rawDevice
          : 'desktop';
      return {
        sessionId: String(data.sessionId || d.id),
        dateKey: String(data.dateKey || ''),
        startedAtMs: Number(data.startedAtMs || 0),
        lastSeenAtMs: Number(data.lastSeenAtMs || 0),
        stage:
          data.stage === 'completed' ||
          data.stage === 'playing' ||
          data.stage === 'name_input' ||
          data.stage === 'frontpage_only'
            ? data.stage
            : 'frontpage_only',
        enteredName: Boolean(data.enteredName),
        startedGame: Boolean(data.startedGame),
        completedGame: Boolean(data.completedGame),
        gamesPlayedCount: Number(data.gamesPlayedCount || 0),
        gamesWonCount: Number(data.gamesWonCount || 0),
        gamesLostCount: Number(data.gamesLostCount || 0),
        playDurationSec: Number(data.playDurationSec || 0),
        siteDurationSec: Number(data.siteDurationSec || 0),
        deviceType,
        regionCountry:
          typeof data.regionCountry === 'string' ? data.regionCountry : undefined,
        regionProvince:
          typeof data.regionProvince === 'string' ? data.regionProvince : undefined,
        regionCity: typeof data.regionCity === 'string' ? data.regionCity : undefined,
        timezoneRegion: String(data.timezoneRegion || 'Tidak Diketahui'),
        geoSource: data.geoSource === 'proxy_header' ? 'proxy_header' : 'timezone_only',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function wipeAllCloudAnalyticsSessions(): Promise<number> {
  let deleted = 0;
  try {
    const snap = await getDocs(query(collection(db, ANALYTICS_COLLECTION), limit(2000)));
    for (const docSnap of snap.docs) {
      await deleteDoc(docSnap.ref);
      deleted += 1;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, ANALYTICS_COLLECTION);
  }
  return deleted;
}

// ============================================================================
// ARTIKEL & BERITA CMS (/articles/{articleId})
// ============================================================================

function mapArticleDoc(id: string, data: Record<string, unknown>): ArticleRecord {
  const publishedAtMs = Number(data.publishedAtMs || 0);
  return {
    slug: isValidArticleSlug(data.slug) ? String(data.slug) : id,
    title: String(data.title || '').slice(0, 120),
    summary: String(data.summary || '').slice(0, 280),
    body: String(data.body || '').slice(0, 12000),
    category: sanitizeArticleCategory(data.category),
    status: sanitizeArticleStatus(data.status),
    coverImageUrl: sanitizeArticleCoverUrl(data.coverImageUrl || DEFAULT_ARTICLE_COVER),
    sourceName: typeof data.sourceName === 'string' ? data.sourceName.slice(0, 60) : '',
    sourceUrl: typeof data.sourceUrl === 'string' ? sanitizeArticleHttpsUrl(data.sourceUrl, true) : '',
    publishedAtMs: Number.isFinite(publishedAtMs) && publishedAtMs > 0 ? Math.round(publishedAtMs) : Date.now(),
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

export function subscribePublishedArticles(
  onData: (articles: ArticleRecord[]) => void,
  onError?: (err: Error) => void,
  maxItems = 30
): Unsubscribe {
  const q = query(
    collection(db, ARTICLES_COLLECTION),
    where('status', '==', 'published'),
    limit(Math.max(1, Math.min(50, maxItems)))
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapArticleDoc(d.id, d.data() as Record<string, unknown>))
        .filter((a) => isValidArticleSlug(a.slug) && a.status === 'published')
        .sort((a, b) => b.publishedAtMs - a.publishedAtMs);
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, ARTICLES_COLLECTION);
        } catch (err) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }
  );
}

export async function fetchPublishedArticleBySlug(slug: string): Promise<ArticleRecord | null> {
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (!isValidArticleSlug(cleanSlug)) return null;
  const docRef = doc(db, ARTICLES_COLLECTION, cleanSlug);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const mapped = mapArticleDoc(snap.id, snap.data() as Record<string, unknown>);
    return mapped.status === 'published' ? mapped : null;
  } catch {
    return null;
  }
}

export async function fetchAllArticlesForAdmin(maxItems = 100): Promise<ArticleRecord[]> {
  try {
    const q = query(
      collection(db, ARTICLES_COLLECTION),
      limit(Math.max(1, Math.min(100, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapArticleDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.publishedAtMs - a.publishedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ARTICLES_COLLECTION);
  }
}

export async function saveArticleToCloud(input: {
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: ArticleCategory;
  status: ArticleStatus;
  coverImageUrl: string;
  sourceName?: string;
  sourceUrl?: string;
  isEditing?: boolean;
  existingPublishedAtMs?: number;
}): Promise<ArticleRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.email !== 'latiefix@gmail.com') {
    throw new Error('Hubungkan akun Google pemilik (latiefix@gmail.com) terlebih dahulu untuk menyimpan berita.');
  }

  const check = validateArticleDraft(input);
  if (!check.valid || !check.normalized) {
    throw new Error(check.error || 'Data artikel belum valid.');
  }
  const clean = check.normalized;
  const docPath = `${ARTICLES_COLLECTION}/${clean.slug}`;
  const docRef = doc(db, ARTICLES_COLLECTION, clean.slug);

  try {
    const nowMs = Date.now();
    const publishedAtMs =
      input.isEditing && input.existingPublishedAtMs && input.existingPublishedAtMs > 0
        ? Math.round(input.existingPublishedAtMs)
        : nowMs;

    if (input.isEditing) {
      await updateDoc(docRef, {
        title: clean.title,
        summary: clean.summary,
        body: clean.body,
        category: clean.category,
        status: clean.status,
        coverImageUrl: clean.coverImageUrl,
        sourceName: clean.sourceName,
        sourceUrl: clean.sourceUrl,
        publishedAtMs,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        slug: clean.slug,
        title: clean.title,
        summary: clean.summary,
        body: clean.body,
        category: clean.category,
        status: clean.status,
        coverImageUrl: clean.coverImageUrl,
        sourceName: clean.sourceName,
        sourceUrl: clean.sourceUrl,
        publishedAtMs,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      slug: clean.slug,
      title: clean.title,
      summary: clean.summary,
      body: clean.body,
      category: clean.category,
      status: clean.status,
      coverImageUrl: clean.coverImageUrl,
      sourceName: clean.sourceName,
      sourceUrl: clean.sourceUrl,
      publishedAtMs,
      authorUid: user.uid,
      updatedAt: new Date(nowMs).toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, input.isEditing ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }
}

export async function deleteArticleFromCloud(slug: string): Promise<void> {
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (!isValidArticleSlug(cleanSlug)) {
    throw new Error('Slug artikel tidak valid.');
  }
  const docPath = `${ARTICLES_COLLECTION}/${cleanSlug}`;
  try {
    await deleteDoc(doc(db, ARTICLES_COLLECTION, cleanSlug));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// =========================================================================
// JUMLAH PEMBACA ARTIKEL & BERITA POPULER (/article_views/{articleId})
// =========================================================================
const VIEWED_SESSION_PREFIX = 'termuwo_viewed_article_';
const inFlightArticleViews = new Set<string>();

export function subscribeArticleViewCounts(
  onData: (counts: Record<string, number>) => void,
  onError?: (err: Error) => void,
  maxItems = 100
): Unsubscribe {
  const q = query(
    collection(db, ARTICLE_VIEWS_COLLECTION),
    where('views', '>=', 0),
    limit(Math.max(1, Math.min(200, maxItems)))
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const next: Record<string, number> = {};
      snapshot.forEach((d) => {
        const rawSlug = d.id.trim().toLowerCase();
        if (!isValidArticleSlug(rawSlug)) return;
        const data = d.data() as Record<string, unknown>;
        next[rawSlug] = normalizeViewCount(data.views);
      });
      onData(next);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, ARTICLE_VIEWS_COLLECTION);
        } catch (err) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }
  );
}

export async function recordArticleView(slug: string): Promise<number | null> {
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (!isValidArticleSlug(cleanSlug)) return null;
  if (inFlightArticleViews.has(cleanSlug)) return null;

  const sessionKey = `${VIEWED_SESSION_PREFIX}${cleanSlug}`;
  if (typeof window !== 'undefined') {
    try {
      if (window.sessionStorage.getItem(sessionKey) === '1') {
        return null;
      }
    } catch {
      // Abaikan jika sessionStorage diblokir mode privat ketat
    }
  }

  inFlightArticleViews.add(cleanSlug);
  const docRef = doc(db, ARTICLE_VIEWS_COLLECTION, cleanSlug);
  const docPath = `${ARTICLE_VIEWS_COLLECTION}/${cleanSlug}`;

  try {
    const nextViews = await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists()) {
        tx.set(docRef, {
          slug: cleanSlug,
          views: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return 1;
      }
      const existingViews = normalizeViewCount((snap.data() as Record<string, unknown>).views);
      const updatedViews = Math.min(100000000, existingViews + 1);
      tx.update(docRef, {
        views: updatedViews,
        updatedAt: serverTimestamp(),
      });
      return updatedViews;
    });

    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(sessionKey, '1');
      } catch {
        // Non-fatal
      }
    }

    return nextViews;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    } catch {
      return null;
    }
  } finally {
    inFlightArticleViews.delete(cleanSlug);
  }
}
