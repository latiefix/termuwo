import type { PlayerDeviceType } from './types';

export type AnalyticsRangePreset = 'today' | '7d' | '30d' | '90d' | 'all' | 'custom';
export type AnalyticsStage = 'frontpage_only' | 'name_input' | 'playing' | 'completed';

export interface AnalyticsSessionRecord {
  sessionId: string;
  dateKey: string; // YYYY-MM-DD (Asia/Jakarta)
  startedAtMs: number;
  lastSeenAtMs: number;
  stage: AnalyticsStage;
  enteredName: boolean;
  startedGame: boolean;
  completedGame: boolean;
  gamesPlayedCount: number;
  gamesWonCount: number;
  gamesLostCount: number;
  playDurationSec: number;
  siteDurationSec: number;
  deviceType: PlayerDeviceType;
  regionCountry?: string;
  regionProvince?: string;
  regionCity?: string;
  timezoneRegion: string;
  geoSource: 'proxy_header' | 'timezone_only';
}

export interface AnalyticsCountItem {
  label: string;
  count: number;
  percent: number;
}

export interface AnalyticsDailyPoint {
  dateKey: string;
  visitors: number;
  players: number;
}

export interface AnalyticsSummary {
  rangePreset: AnalyticsRangePreset;
  fromDateKey: string | null;
  toDateKey: string | null;
  totalVisitors: number;
  lifetimeVisitors: number;
  frontpageOnlyCount: number;
  enteredNameOnlyCount: number;
  enteredNameTotalCount: number;
  startedGameCount: number;
  completedGameCount: number;
  totalPlayDurationSec: number;
  avgPlayDurationSec: number;
  avgSiteDurationSec: number;
  conversionStartRatePct: number;
  hasProxyGeoData: boolean;
  devices: Record<PlayerDeviceType, number>;
  provinces: AnalyticsCountItem[];
  cities: AnalyticsCountItem[];
  timezones: AnalyticsCountItem[];
  dailySeries: AnalyticsDailyPoint[];
}

const INDONESIA_PROVINCE_BY_CODE: Record<string, string> = {
  AC: 'Aceh',
  BA: 'Bali',
  BB: 'Kep. Bangka Belitung',
  BE: 'Bengkulu',
  BT: 'Banten',
  GO: 'Gorontalo',
  JA: 'Jambi',
  JB: 'Jawa Barat',
  JI: 'Jawa Timur',
  JK: 'DKI Jakarta',
  JT: 'Jawa Tengah',
  KB: 'Kalimantan Barat',
  KI: 'Kalimantan Timur',
  KR: 'Kepulauan Riau',
  KS: 'Kalimantan Selatan',
  KT: 'Kalimantan Tengah',
  KU: 'Kalimantan Utara',
  LA: 'Lampung',
  MA: 'Maluku',
  MU: 'Maluku Utara',
  NB: 'Nusa Tenggara Barat',
  NT: 'Nusa Tenggara Timur',
  PA: 'Papua',
  PB: 'Papua Barat',
  PD: 'Papua Barat Daya',
  PE: 'Papua Pegunungan',
  PS: 'Papua Selatan',
  PT: 'Papua Tengah',
  RI: 'Riau',
  SA: 'Sulawesi Utara',
  SB: 'Sumatera Barat',
  SG: 'Sulawesi Tenggara',
  SN: 'Sulawesi Selatan',
  SR: 'Sulawesi Barat',
  SS: 'Sumatera Selatan',
  ST: 'Sulawesi Tengah',
  SU: 'Sumatera Utara',
  YO: 'DI Yogyakarta',
};

export function getJakartaDateKey(ms: number = Date.now()): string {
  const safeMs = Number.isFinite(ms) ? ms : Date.now();
  // Asia/Jakarta adalah UTC+7 tetap tanpa DST
  const jakartaDate = new Date(safeMs + 7 * 60 * 60 * 1000);
  const y = jakartaDate.getUTCFullYear();
  const m = String(jakartaDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(jakartaDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return getJakartaDateKey();
  const baseMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const shifted = new Date(baseMs + deltaDays * 86_400_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function mapTimezoneToRegionLabel(rawTimezone: unknown): string {
  const tz = typeof rawTimezone === 'string' ? rawTimezone.trim() : '';
  const lower = tz.toLowerCase();
  if (!lower) return 'Tidak Diketahui';
  if (lower === 'asia/jakarta' || lower === 'asia/pontianak') {
    return 'WIB • Indonesia Barat';
  }
  if (lower === 'asia/makassar' || lower === 'asia/ujung_pandang') {
    return 'WITA • Indonesia Tengah';
  }
  if (lower === 'asia/jayapura') {
    return 'WIT • Indonesia Timur';
  }
  if (lower.startsWith('asia/')) {
    return `Asia (${tz.slice(5).replace(/_/g, ' ')})`;
  }
  return tz.slice(0, 48);
}

export function mapIndonesianProvinceCode(countryRaw: unknown, regionRaw: unknown): string | undefined {
  const country = typeof countryRaw === 'string' ? countryRaw.trim().toUpperCase() : '';
  const region = typeof regionRaw === 'string' ? regionRaw.trim() : '';
  if (!region) return undefined;
  const upperRegion = region.toUpperCase();
  if (country === 'ID' || !country) {
    if (INDONESIA_PROVINCE_BY_CODE[upperRegion]) {
      return INDONESIA_PROVINCE_BY_CODE[upperRegion];
    }
    const stripped = upperRegion.replace(/^ID-/, '');
    if (INDONESIA_PROVINCE_BY_CODE[stripped]) {
      return INDONESIA_PROVINCE_BY_CODE[stripped];
    }
  }
  if (region.length >= 2 && region.length <= 48 && upperRegion !== 'ZZ') {
    return region.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return undefined;
}

export function normalizeCityLabel(cityRaw: unknown): string | undefined {
  if (typeof cityRaw !== 'string') return undefined;
  const clean = cityRaw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  if (!clean || clean === '?' || clean.toUpperCase() === 'ZZ' || clean.toLowerCase() === 'unknown') {
    return undefined;
  }
  return clean.slice(0, 48).replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDurationIndo(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (sec < 60) return `${sec} detik`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}j ${mins}m` : `${hours} jam`;
  }
  return remSec > 0 ? `${mins}m ${remSec}d` : `${mins} menit`;
}

export function mergeAnalyticsSessionLists(
  primary: readonly AnalyticsSessionRecord[],
  secondary: readonly AnalyticsSessionRecord[]
): AnalyticsSessionRecord[] {
  const byId = new Map<string, AnalyticsSessionRecord>();
  const upsert = (rec: AnalyticsSessionRecord) => {
    if (!rec || !rec.sessionId) return;
    const prev = byId.get(rec.sessionId);
    if (!prev) {
      byId.set(rec.sessionId, rec);
      return;
    }
    byId.set(rec.sessionId, {
      ...prev,
      ...rec,
      startedAtMs: Math.min(prev.startedAtMs, rec.startedAtMs),
      lastSeenAtMs: Math.max(prev.lastSeenAtMs, rec.lastSeenAtMs),
      enteredName: prev.enteredName || rec.enteredName,
      startedGame: prev.startedGame || rec.startedGame,
      completedGame: prev.completedGame || rec.completedGame,
      gamesPlayedCount: Math.max(prev.gamesPlayedCount, rec.gamesPlayedCount),
      gamesWonCount: Math.max(prev.gamesWonCount, rec.gamesWonCount),
      gamesLostCount: Math.max(prev.gamesLostCount, rec.gamesLostCount),
      playDurationSec: Math.max(prev.playDurationSec, rec.playDurationSec),
      siteDurationSec: Math.max(prev.siteDurationSec, rec.siteDurationSec),
      stage:
        rec.completedGame || prev.completedGame
          ? 'completed'
          : rec.startedGame || prev.startedGame
          ? 'playing'
          : rec.enteredName || prev.enteredName
          ? 'name_input'
          : 'frontpage_only',
      regionProvince: rec.regionProvince || prev.regionProvince,
      regionCity: rec.regionCity || prev.regionCity,
      regionCountry: rec.regionCountry || prev.regionCountry,
      geoSource:
        rec.geoSource === 'proxy_header' || prev.geoSource === 'proxy_header'
          ? 'proxy_header'
          : 'timezone_only',
    });
  };
  primary.forEach(upsert);
  secondary.forEach(upsert);
  return Array.from(byId.values()).sort((a, b) => b.lastSeenAtMs - a.lastSeenAtMs);
}

export function resolveRangeDateBounds(
  preset: AnalyticsRangePreset,
  customFrom?: string,
  customTo?: string,
  nowMs: number = Date.now()
): { fromDateKey: string | null; toDateKey: string | null } {
  const todayKey = getJakartaDateKey(nowMs);
  if (preset === 'today') {
    return { fromDateKey: todayKey, toDateKey: todayKey };
  }
  if (preset === '7d') {
    return { fromDateKey: shiftDateKey(todayKey, -6), toDateKey: todayKey };
  }
  if (preset === '30d') {
    return { fromDateKey: shiftDateKey(todayKey, -29), toDateKey: todayKey };
  }
  if (preset === '90d') {
    return { fromDateKey: shiftDateKey(todayKey, -89), toDateKey: todayKey };
  }
  if (preset === 'custom') {
    const validFrom = customFrom && /^\d{4}-\d{2}-\d{2}$/.test(customFrom) ? customFrom : todayKey;
    const validTo = customTo && /^\d{4}-\d{2}-\d{2}$/.test(customTo) ? customTo : todayKey;
    return validFrom <= validTo
      ? { fromDateKey: validFrom, toDateKey: validTo }
      : { fromDateKey: validTo, toDateKey: validFrom };
  }
  return { fromDateKey: null, toDateKey: null };
}

function mapCountsToSortedItems(counts: Map<string, number>, total: number, limit = 12): AnalyticsCountItem[] {
  const denom = Math.max(1, total);
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, count]) => ({
      label,
      count,
      percent: Math.round((count / denom) * 100),
    }));
}

export function aggregateAnalyticsSessions(
  sessions: readonly AnalyticsSessionRecord[],
  preset: AnalyticsRangePreset = 'all',
  customFrom?: string,
  customTo?: string,
  nowMs: number = Date.now()
): AnalyticsSummary {
  const { fromDateKey, toDateKey } = resolveRangeDateBounds(preset, customFrom, customTo, nowMs);

  const filtered = sessions.filter((s) => {
    const key = s.dateKey || getJakartaDateKey(s.startedAtMs);
    if (fromDateKey && key < fromDateKey) return false;
    if (toDateKey && key > toDateKey) return false;
    return true;
  });

  let frontpageOnlyCount = 0;
  let enteredNameOnlyCount = 0;
  let enteredNameTotalCount = 0;
  let startedGameCount = 0;
  let completedGameCount = 0;
  let totalPlayDurationSec = 0;
  let totalSiteDurationSec = 0;
  let hasProxyGeoData = false;

  const devices: Record<PlayerDeviceType, number> = {
    smartphone: 0,
    tablet: 0,
    desktop: 0,
  };
  const provinceCounts = new Map<string, number>();
  const cityCounts = new Map<string, number>();
  const timezoneCounts = new Map<string, number>();
  const dailyMap = new Map<string, { visitors: number; players: number }>();

  for (const s of filtered) {
    const didName = Boolean(s.enteredName || s.startedGame || s.completedGame);
    const didStart = Boolean(s.startedGame || s.completedGame);
    const didComplete = Boolean(s.completedGame);

    if (!didName && !didStart) {
      frontpageOnlyCount += 1;
    } else if (didName && !didStart) {
      enteredNameOnlyCount += 1;
    }

    if (didName) enteredNameTotalCount += 1;
    if (didStart) startedGameCount += 1;
    if (didComplete) completedGameCount += 1;

    totalPlayDurationSec += Math.max(0, Number(s.playDurationSec || 0));
    totalSiteDurationSec += Math.max(0, Number(s.siteDurationSec || 0));

    if (s.deviceType === 'smartphone' || s.deviceType === 'tablet' || s.deviceType === 'desktop') {
      devices[s.deviceType] += 1;
    }

    if (s.geoSource === 'proxy_header' && (s.regionProvince || s.regionCity)) {
      hasProxyGeoData = true;
    }
    if (s.regionProvince) {
      provinceCounts.set(s.regionProvince, (provinceCounts.get(s.regionProvince) || 0) + 1);
    }
    if (s.regionCity) {
      const cityLabel = s.regionProvince ? `${s.regionCity} (${s.regionProvince})` : s.regionCity;
      cityCounts.set(cityLabel, (cityCounts.get(cityLabel) || 0) + 1);
    }

    const tzLabel = s.timezoneRegion || 'Tidak Diketahui';
    timezoneCounts.set(tzLabel, (timezoneCounts.get(tzLabel) || 0) + 1);

    const dk = s.dateKey || getJakartaDateKey(s.startedAtMs);
    const dayEntry = dailyMap.get(dk) || { visitors: 0, players: 0 };
    dayEntry.visitors += 1;
    if (didStart) dayEntry.players += 1;
    dailyMap.set(dk, dayEntry);
  }

  const totalVisitors = filtered.length;
  const avgPlayDurationSec =
    startedGameCount > 0 ? Math.round(totalPlayDurationSec / startedGameCount) : 0;
  const avgSiteDurationSec =
    totalVisitors > 0 ? Math.round(totalSiteDurationSec / totalVisitors) : 0;
  const conversionStartRatePct =
    totalVisitors > 0 ? Math.round((startedGameCount / totalVisitors) * 100) : 0;

  const dailySeries: AnalyticsDailyPoint[] = Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-14)
    .map(([dateKey, vals]) => ({
      dateKey,
      visitors: vals.visitors,
      players: vals.players,
    }));

  return {
    rangePreset: preset,
    fromDateKey,
    toDateKey,
    totalVisitors,
    lifetimeVisitors: sessions.length,
    frontpageOnlyCount,
    enteredNameOnlyCount,
    enteredNameTotalCount,
    startedGameCount,
    completedGameCount,
    totalPlayDurationSec,
    avgPlayDurationSec,
    avgSiteDurationSec,
    conversionStartRatePct,
    hasProxyGeoData,
    devices,
    provinces: mapCountsToSortedItems(provinceCounts, totalVisitors, 15),
    cities: mapCountsToSortedItems(cityCounts, totalVisitors, 15),
    timezones: mapCountsToSortedItems(timezoneCounts, totalVisitors, 10),
    dailySeries,
  };
}
