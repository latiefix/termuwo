import { isForbiddenGuardName, mergeLocalLeaderboard, sanitizeGuardName } from './rules';
import type { GameRunSummary, LeaderboardEntry, PlayerSettings } from './types';

const LEADERBOARD_KEY = 'serangan_termul_lincah_leaderboard_v4';
const LEGACY_KEYS_TO_CLEAR = [
  'serangan_termul_lincah_leaderboard_v1',
  'serangan_termul_lincah_leaderboard_v2',
  'serangan_termul_lincah_leaderboard_v3',
  'serangan_termul_lincah_pending_sync_v1',
  'serangan_termul_lincah_pending_sync_v2',
  'serangan_termul_lincah_pending_sync_v3',
  'serangan_termul_lincah_reset_v3_done',
];
const RESET_MARKER_KEY = 'serangan_termul_lincah_reset_v4_done';
const RESET_EPOCH_MARKER_KEY = 'serangan_termul_lincah_reset_epoch_v4';
const SETTINGS_KEY = 'serangan_termul_lincah_settings_v1';
const DEVICE_ID_KEY = 'serangan_termul_lincah_device_id_v1';
const PENDING_SYNC_KEY = 'serangan_termul_lincah_pending_sync_v4';

const DEFAULT_SETTINGS: PlayerSettings = {
  lastGuardName: '',
  bgmEnabled: true,
  sfxEnabled: true,
  autoSunEnabled: true,
};

function ensureCleanResetOnce(): void {
  try {
    if (localStorage.getItem(RESET_MARKER_KEY) === '1') return;
    LEGACY_KEYS_TO_CLEAR.forEach((key) => {
      localStorage.removeItem(key);
    });
    localStorage.setItem(RESET_MARKER_KEY, '1');
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function applyBackendLeaderboardEpochReset(epoch: number): boolean {
  if (!epoch || epoch <= 0) return false;
  try {
    const prev = Number(localStorage.getItem(RESET_EPOCH_MARKER_KEY) || 0);
    if (prev >= epoch) return false;
    localStorage.removeItem(LEADERBOARD_KEY);
    localStorage.removeItem(PENDING_SYNC_KEY);
    localStorage.setItem(RESET_EPOCH_MARKER_KEY, String(epoch));
    return true;
  } catch {
    return false;
  }
}

export function clearAllLocalScores(): void {
  try {
    localStorage.removeItem(LEADERBOARD_KEY);
    localStorage.removeItem(PENDING_SYNC_KEY);
    LEGACY_KEYS_TO_CLEAR.forEach((key) => {
      localStorage.removeItem(key);
    });
  } catch {
    // Ignore storage errors
  }
}

export function removeLocalLeaderboardEntry(entryIdOrName: string): LeaderboardEntry[] {
  const current = loadLocalLeaderboard();
  const key = entryIdOrName.trim().toLowerCase();
  const next = current.filter(
    (entry) => entry.id.toLowerCase() !== key && entry.guardName.toLowerCase() !== key
  );
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function loadPlayerSettings(forbiddenNames?: readonly string[]): PlayerSettings {
  ensureCleanResetOnce();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
    const cleanName =
      typeof parsed.lastGuardName === 'string' ? sanitizeGuardName(parsed.lastGuardName) : '';
    const allowedName =
      cleanName && !isForbiddenGuardName(cleanName, forbiddenNames) ? cleanName : '';
    return {
      lastGuardName: allowedName,
      bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : true,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      autoSunEnabled: typeof parsed.autoSunEnabled === 'boolean' ? parsed.autoSunEnabled : true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function hasSavedPlayerSettings(): boolean {
  try {
    return Boolean(localStorage.getItem(SETTINGS_KEY));
  } catch {
    return false;
  }
}

export function savePlayerSettings(settings: PlayerSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,32}$/.test(existing)) {
      return existing;
    }
    const generated =
      Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'localdev1';
  }
}

export function getGuestCloudDocId(guardName: string): string {
  const clean = sanitizeGuardName(guardName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 16);
  const slug = clean || 'penjaga';
  const rawDeviceId = getOrCreateDeviceId()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);
  const deviceId = rawDeviceId.length >= 6 ? rawDeviceId : 'localdev1';
  const suffix = `${slug}_${deviceId}`.slice(0, 64);
  return `guest_${suffix}`;
}

export function loadPendingCloudRuns(): GameRunSummary[] {
  ensureCleanResetOnce();
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GameRunSummary[]) : [];
  } catch {
    return [];
  }
}

export function enqueuePendingCloudRun(
  run: GameRunSummary,
  forbiddenNames?: readonly string[]
): void {
  ensureCleanResetOnce();
  if (isForbiddenGuardName(run.guardName, forbiddenNames)) return;
  try {
    const queue = loadPendingCloudRuns();
    const id = run.id || `pending_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (queue.some((r) => r.id === id)) return;
    const next = [...queue, { ...run, id }].slice(-15);
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function removePendingCloudRun(runId: string): void {
  try {
    const queue = loadPendingCloudRuns();
    const next = queue.filter((r) => r.id !== runId);
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function loadLocalLeaderboard(forbiddenNames?: readonly string[]): LeaderboardEntry[] {
  ensureCleanResetOnce();
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LeaderboardEntry[];
      if (Array.isArray(parsed)) {
        return parsed
          .filter((entry) => !isForbiddenGuardName(entry.guardName || '', forbiddenNames))
          .sort((a, b) => (b.bestScore || 0) - (a.bestScore || 0));
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function saveRunToLocalLeaderboard(
  run: GameRunSummary,
  forbiddenNames?: readonly string[]
): LeaderboardEntry[] {
  const current = loadLocalLeaderboard(forbiddenNames);
  if (isForbiddenGuardName(run.guardName || '', forbiddenNames)) {
    return current;
  }
  const next = mergeLocalLeaderboard(current, run);
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
