import { DEFAULT_FORBIDDEN_NAMES } from './config';
import type {
  EnemyKind,
  GameRunSummary,
  LeaderboardEntry,
  PlantConfigItem,
  PlantType,
  PlayerDeviceType,
  SpawnQueueItem,
} from './types';

export const ROWS = 5;
export const COLS = 9;
export const MAX_WAVES = 15;
export const PREP_DURATION = 28;
export const INTER_WAVE_PREP = 10;
export const MAX_SUN_POINTS_PER_WAVE = 180; // Maks 12 butir beras bernilai poin (12 x 15 = 180) per gelombang agar anti-farming
export const SUN_ENERGY_VALUE = 25;
export const SUN_SCORE_VALUE = 15;

export const PLANT_CONFIG: Record<PlantType, PlantConfigItem> & { shovel: { name: string; cost: number } } = {
  sunflower: { name: 'MBG', cost: 50, hp: 110, sunInterval: 7.5 },
  peashooter: { name: 'Kopdes', cost: 100, hp: 130, shootInterval: 1.38 },
  wallnut: { name: 'Danantara', cost: 50, hp: 520 },
  bomb: { name: 'Pengebom', cost: 125, hp: 999, fuse: 0.75 },
  shovel: { name: 'Sekop', cost: 15 },
};

export interface EnemySkillSpec {
  skillName: string;
  biteInterval: number;
  biteDmg: number;
  bashEveryNBites: number;
  bashDmg: number;
  canRangedSkill: boolean;
  rangedCooldown: number;
  rangedWindup: number;
  rangedRangeCols: number;
  rangedDmg: number;
  rangedSpeedCols: number;
  rangedLanes: number;
  rangedBurstCount: number;
}

export function sanitizeGuardName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, 16);
}

function normalizeTokenText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isForbiddenGuardName(
  raw: string,
  forbiddenNames: readonly string[] = DEFAULT_FORBIDDEN_NAMES
): boolean {
  const cleaned = sanitizeGuardName(raw);
  if (!cleaned) return false;
  const normalized = normalizeTokenText(cleaned);
  const compact = normalized.replace(/\s+/g, '');
  const words = normalized ? normalized.split(' ') : [];

  for (const blockedRaw of forbiddenNames) {
    const blockedNorm = normalizeTokenText(blockedRaw);
    if (!blockedNorm) continue;
    const blockedCompact = blockedNorm.replace(/\s+/g, '');

    if (normalized === blockedNorm || compact === blockedCompact) {
      return true;
    }

    if (blockedNorm.includes(' ')) {
      if (normalized.includes(blockedNorm) || compact.includes(blockedCompact)) {
        return true;
      }
    } else if (words.includes(blockedNorm)) {
      return true;
    }
  }
  return false;
}

export function validateGuardName(
  raw: string,
  forbiddenNames: readonly string[] = DEFAULT_FORBIDDEN_NAMES
): { valid: boolean; name: string; reason?: 'length' | 'forbidden' } {
  const name = sanitizeGuardName(raw);
  if (name.length < 2 || name.length > 16) {
    return { valid: false, name, reason: 'length' };
  }
  if (isForbiddenGuardName(name, forbiddenNames)) {
    return { valid: false, name, reason: 'forbidden' };
  }
  return { valid: true, name };
}

export function isBossWave(waveNum: number, maxWaves: number = MAX_WAVES): boolean {
  return waveNum === 5 || waveNum === 10 || waveNum >= maxWaves;
}

export function getGridCellFromPoint(
  x: number,
  y: number,
  rectWidth: number,
  rectHeight: number
): { row: number; col: number } | null {
  if (rectWidth <= 0 || rectHeight <= 0) return null;
  if (x < 0 || y < 0 || x > rectWidth || y > rectHeight) return null;
  const col = Math.min(COLS - 1, Math.max(0, Math.floor((x / rectWidth) * COLS)));
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor((y / rectHeight) * ROWS)));
  return { row, col };
}

export function getBossTierForWave(waveNum: number, maxWaves: number = MAX_WAVES): 1 | 2 | 3 {
  if (waveNum >= maxWaves) return 3;
  if (waveNum >= 10) return 2;
  return 1;
}

/**
 * Menentukan babak musik latar (1, 2, atau 3) agar BGM otomatis berganti
 * setiap pemain melewati pertarungan melawan Raja Termul (Gelombang 5 & 10).
 */
export function getBgmStageForWave(
  waveNum: number,
  maxWaves: number = MAX_WAVES,
  bossDefeatedThisWave = false
): 1 | 2 | 3 {
  const safeWave = Math.max(1, Math.min(Math.max(MAX_WAVES, maxWaves), waveNum));
  if (safeWave >= 11 || (safeWave === 10 && bossDefeatedThisWave)) {
    return 3;
  }
  if (safeWave >= 6 || (safeWave === 5 && bossDefeatedThisWave)) {
    return 2;
  }
  return 1;
}

/**
 * Spesifikasi skill serangan progresif untuk SEMUA jenis kodok di setiap gelombang:
 * bukan hanya melompat & menggigit, tiap jenis kodok mendapat kemampuan tempur baru
 * seiring naiknya gelombang (Gelombang 1–15+).
 */
export function getEnemySkillSpec(
  type: EnemyKind,
  waveNum: number,
  maxWaves: number = MAX_WAVES
): EnemySkillSpec {
  const w = Math.max(1, Math.min(Math.max(MAX_WAVES, maxWaves), waveNum));

  if (type === 'boss') {
    const tier = getBossTierForWave(w, maxWaves);
    if (tier === 3) {
      return {
        skillName: 'Bom Lumpur 3 Jalur & Hantaman Kaisar',
        biteInterval: 0.52,
        biteDmg: 46,
        bashEveryNBites: 2,
        bashDmg: 82,
        canRangedSkill: true,
        rangedCooldown: 3.3,
        rangedWindup: 0.45,
        rangedRangeCols: 6.4,
        rangedDmg: 34,
        rangedSpeedCols: 1.65,
        rangedLanes: 3,
        rangedBurstCount: 1,
      };
    }
    if (tier === 2) {
      return {
        skillName: 'Semburan Ganda Raja Amuk',
        biteInterval: 0.56,
        biteDmg: 38,
        bashEveryNBites: 2,
        bashDmg: 66,
        canRangedSkill: true,
        rangedCooldown: 3.9,
        rangedWindup: 0.46,
        rangedRangeCols: 6.0,
        rangedDmg: 28,
        rangedSpeedCols: 1.5,
        rangedLanes: 2,
        rangedBurstCount: 1,
      };
    }
    return {
      skillName: 'Semburan Lumpur Raja Fase I',
      biteInterval: 0.6,
      biteDmg: 32,
      bashEveryNBites: 3,
      bashDmg: 56,
      canRangedSkill: true,
      rangedCooldown: 4.5,
      rangedWindup: 0.48,
      rangedRangeCols: 5.5,
      rangedDmg: 22,
      rangedSpeedCols: 1.38,
      rangedLanes: 1,
      rangedBurstCount: 1,
    };
  }

  if (type === 'spitter') {
    const burst = w >= 11 ? 2 : 1;
    return {
      skillName: burst > 1 ? 'Semburan Racun Ganda' : 'Bola Lumpur Beracun',
      biteInterval: 0.62,
      biteDmg: 18 + Math.max(0, w - 8) * 2,
      bashEveryNBites: 3,
      bashDmg: 30 + Math.max(0, w - 8) * 2,
      canRangedSkill: true,
      rangedCooldown: Math.max(2.3, 3.3 - Math.max(0, w - 8) * 0.14),
      rangedWindup: 0.4,
      rangedRangeCols: 5.8,
      rangedDmg: 20 + Math.max(0, w - 8) * 2,
      rangedSpeedCols: 1.48 + Math.max(0, w - 8) * 0.04,
      rangedLanes: 1,
      rangedBurstCount: burst,
    };
  }

  if (type === 'armored') {
    return {
      skillName: 'Hantaman Perisai & Serpihan Baja',
      biteInterval: 0.62,
      biteDmg: 22 + Math.max(0, w - 6) * 2,
      bashEveryNBites: 2,
      bashDmg: 38 + Math.max(0, w - 6) * 3,
      canRangedSkill: w >= 6,
      rangedCooldown: Math.max(3.6, 5.1 - Math.max(0, w - 6) * 0.16),
      rangedWindup: 0.36,
      rangedRangeCols: 2.9,
      rangedDmg: 13 + Math.max(0, w - 6) * 1.5,
      rangedSpeedCols: 1.32,
      rangedLanes: 1,
      rangedBurstCount: 1,
    };
  }

  if (type === 'fast') {
    return {
      skillName: 'Terkam Kilat & Bola Petir Lincah',
      biteInterval: 0.45,
      biteDmg: 16 + Math.max(0, w - 7) * 2,
      bashEveryNBites: 3,
      bashDmg: 28 + Math.max(0, w - 7) * 2,
      canRangedSkill: w >= 7,
      rangedCooldown: Math.max(3.1, 4.4 - Math.max(0, w - 7) * 0.15),
      rangedWindup: 0.3,
      rangedRangeCols: 3.3,
      rangedDmg: 12 + Math.max(0, w - 7) * 1.5,
      rangedSpeedCols: 1.85,
      rangedLanes: 1,
      rangedBurstCount: 1,
    };
  }

  // Kodok Termul Lincah: mulai Gelombang 3 mendapat skill Cambuk Lendir Mini jarak pendek-menengah + hantaman krusial mulai Gelombang 4
  const hasSlimeFlick = w >= 3;
  return {
    skillName: hasSlimeFlick ? 'Cambuk Lendir Mini & Terkaman' : 'Gigitan Lincah',
    biteInterval: Math.max(0.54, 0.66 - Math.max(0, w - 1) * 0.01),
    biteDmg: 16 + Math.min(8, Math.floor((w - 1) * 1.1)),
    bashEveryNBites: w >= 4 ? 3 : 0,
    bashDmg: 26 + Math.min(12, w),
    canRangedSkill: hasSlimeFlick,
    rangedCooldown: Math.max(3.8, 5.8 - Math.max(0, w - 3) * 0.16),
    rangedWindup: 0.32,
    rangedRangeCols: 2.4,
    rangedDmg: 9 + Math.min(7, Math.max(0, w - 3)),
    rangedSpeedCols: 1.35,
    rangedLanes: 1,
    rangedBurstCount: 1,
  };
}

/**
 * Skala kecepatan berbasis lebar petak (cols/detik) agar pengalaman bermain
 * seimbang baik di layar HP/tablet maupun desktop.
 */
export function getEnemyColsPerSec(
  type: EnemyKind,
  waveNum: number,
  speedScale: number = 1,
  maxWaves: number = MAX_WAVES
): number {
  const safeWave = Math.max(1, Math.min(Math.max(MAX_WAVES, maxWaves), waveNum));
  let base = 0.095 + Math.min(8, safeWave - 1) * 0.006;
  if (type === 'boss') {
    if (safeWave >= maxWaves) base = 0.098;
    else if (safeWave >= 10) base = 0.09;
    else base = 0.082;
  } else if (type === 'fast') {
    base = 0.155 + Math.max(0, safeWave - 6) * 0.008;
  } else if (type === 'spitter') {
    base = 0.082 + Math.max(0, safeWave - 8) * 0.005;
  } else if (type === 'armored') {
    base = 0.088 + Math.max(0, safeWave - 6) * 0.005;
  }
  return base * Math.max(0.5, Math.min(2.5, speedScale));
}

export function getEnemyPixelSpeed(colsPerSec: number, cellW: number): number {
  return colsPerSec * Math.max(36, cellW);
}

export function getEnemyMaxHp(
  type: EnemyKind,
  waveNum: number,
  hpScale: number = 1,
  maxWaves: number = MAX_WAVES
): number {
  const safeWave = Math.max(1, Math.min(Math.max(MAX_WAVES, maxWaves), waveNum));
  let base = 115 + Math.min(9, safeWave - 1) * 14;
  if (type === 'boss') {
    if (safeWave >= maxWaves) base = 2800;
    else if (safeWave >= 10) base = 1850;
    else base = 1100;
  } else if (type === 'armored') {
    base = 240 + Math.max(0, safeWave - 6) * 26;
  } else if (type === 'spitter') {
    base = 175 + Math.max(0, safeWave - 8) * 18;
  } else if (type === 'fast') {
    base = 125 + Math.max(0, safeWave - 6) * 14;
  }
  return Math.max(20, Math.round(base * Math.max(0.5, Math.min(2.5, hpScale))));
}

export function getEnemyScoreReward(
  type: EnemyKind,
  waveNum: number,
  maxWaves: number = MAX_WAVES
): number {
  if (type === 'boss') {
    if (waveNum >= maxWaves) return 3000;
    if (waveNum >= 10) return 1800;
    return 1100;
  }
  if (type === 'spitter') return 220;
  if (type === 'armored') return 190;
  if (type === 'fast') return 160;
  return 100 + Math.max(0, Math.min(50, (waveNum - 1) * 5));
}

export function canEnemySpitAtTarget(
  enemyX: number,
  canvasWidth: number,
  cellW: number,
  plantCenterX: number,
  maxRangeCols = 5.8
): boolean {
  if (enemyX > canvasWidth - cellW * 0.35) return false;
  const dist = enemyX - plantCenterX;
  return dist > cellW * 0.45 && dist <= cellW * maxRangeCols;
}

/**
 * Kinematika lompatan kodok 2 fase (Melayang parabola + Jongkok mendarat)
 * sehingga semua kodok benar-benar melompat, bukan merayap konstan.
 */
export function getFrogHopKinematics(
  walkPhase: number,
  isBlocking: boolean,
  isBoss: boolean
): {
  airRatio: number;
  hopLift: number;
  speedMultiplier: number;
  legStretch: number;
  squashY: number;
  tilt: number;
} {
  if (isBlocking) {
    return {
      airRatio: 0,
      hopLift: 0,
      speedMultiplier: 0,
      legStretch: 0,
      squashY: 1,
      tilt: 0,
    };
  }

  const twoPi = Math.PI * 2;
  const phase = ((walkPhase % twoPi) + twoPi) % twoPi;

  if (phase < Math.PI) {
    const airRatio = Math.sin(phase);
    return {
      airRatio,
      hopLift: airRatio * (isBoss ? 25 : 19),
      speedMultiplier: Math.PI * airRatio,
      legStretch: airRatio,
      squashY: 1 + airRatio * 0.08,
      tilt: Math.cos(phase) * -0.15,
    };
  }

  const crouchPulse = Math.sin(phase - Math.PI);
  return {
    airRatio: 0,
    hopLift: 0,
    speedMultiplier: 0,
    legStretch: 0,
    squashY: 1 - crouchPulse * 0.09,
    tilt: 0,
  };
}

export function getCombatThresholds(cellW: number) {
  const safeCell = Math.max(36, cellW);
  return {
    termulHitRadius: safeCell * 0.18,
    bossHitRadius: safeCell * 0.25,
    plantHitRadius: safeCell * 0.22,
    bossBreachX: safeCell * 0.26,
    mowerTriggerX: safeCell * 0.22,
    emptyBreachX: safeCell * 0.14,
  };
}

function shuffleLanes(rng: () => number): number[] {
  const arr = [0, 1, 2, 3, 4];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pushPatternQueue(
  queue: SpawnQueueItem[],
  pattern: EnemyKind[],
  baseDelay: number,
  stepDelay: number,
  rng: () => number
): void {
  let currentPool = shuffleLanes(rng);
  for (let i = 0; i < pattern.length; i++) {
    if (i > 0 && i % ROWS === 0) {
      currentPool = shuffleLanes(rng);
    }
    queue.push({
      type: pattern[i],
      row: currentPool[i % ROWS],
      delay: baseDelay + i * stepDelay,
    });
  }
}

export function buildWaveQueue(
  waveNum: number,
  rng: () => number = Math.random,
  maxWaves: number = MAX_WAVES
): SpawnQueueItem[] {
  const queue: SpawnQueueItem[] = [];

  if (waveNum === 5) {
    // Gelombang 5: Raja Termul Pertama muncul di jalur ACAK + pengawal Lincah & Zirah pembuka
    const bossRow = Math.floor(rng() * ROWS);
    queue.push({ type: 'boss', row: bossRow, delay: 1.4 });
    pushPatternQueue(
      queue,
      ['termul', 'termul', 'armored', 'termul', 'termul', 'termul', 'armored', 'termul'],
      2.3,
      2.05,
      rng
    );
    return queue;
  }

  if (waveNum === 6) {
    pushPatternQueue(
      queue,
      [
        'armored', 'termul', 'armored', 'termul', 'termul',
        'armored', 'termul', 'armored', 'termul', 'armored', 'termul',
      ],
      0.8,
      2.2,
      rng
    );
    return queue;
  }

  if (waveNum === 7) {
    pushPatternQueue(
      queue,
      [
        'fast', 'armored', 'fast', 'termul', 'fast',
        'armored', 'fast', 'termul', 'armored', 'fast',
        'termul', 'armored', 'fast',
      ],
      0.8,
      1.95,
      rng
    );
    return queue;
  }

  if (waveNum === 8) {
    pushPatternQueue(
      queue,
      [
        'armored', 'spitter', 'termul', 'spitter', 'fast',
        'armored', 'spitter', 'fast', 'spitter', 'armored',
        'termul', 'spitter', 'fast',
      ],
      0.8,
      2.0,
      rng
    );
    return queue;
  }

  if (waveNum === 9) {
    pushPatternQueue(
      queue,
      [
        'fast', 'spitter', 'armored', 'fast', 'spitter',
        'armored', 'spitter', 'fast', 'armored', 'spitter',
        'fast', 'spitter', 'armored', 'fast',
      ],
      0.8,
      1.85,
      rng
    );
    return queue;
  }

  if (waveNum === 10) {
    // Gelombang 10: Raja Termul Kedua (Amuk Fase II) di jalur ACAK + pengawal elit
    const bossRow = Math.floor(rng() * ROWS);
    queue.push({ type: 'boss', row: bossRow, delay: 1.4 });
    pushPatternQueue(
      queue,
      [
        'armored', 'spitter', 'fast', 'armored', 'spitter',
        'fast', 'armored', 'spitter', 'fast', 'armored', 'spitter', 'fast',
      ],
      2.2,
      1.85,
      rng
    );
    return queue;
  }

  if (waveNum === 11) {
    pushPatternQueue(
      queue,
      [
        'armored', 'fast', 'spitter', 'armored', 'spitter',
        'fast', 'armored', 'spitter', 'fast', 'armored',
        'spitter', 'fast', 'armored', 'spitter', 'fast',
      ],
      0.7,
      1.7,
      rng
    );
    return queue;
  }

  if (waveNum === 12) {
    pushPatternQueue(
      queue,
      [
        'spitter', 'armored', 'fast', 'spitter', 'armored',
        'fast', 'spitter', 'fast', 'armored', 'spitter',
        'armored', 'fast', 'spitter', 'armored', 'fast', 'spitter',
      ],
      0.7,
      1.6,
      rng
    );
    return queue;
  }

  if (waveNum === 13) {
    pushPatternQueue(
      queue,
      [
        'fast', 'spitter', 'armored', 'spitter', 'fast',
        'armored', 'spitter', 'fast', 'spitter', 'armored',
        'fast', 'spitter', 'armored', 'fast', 'spitter', 'armored', 'spitter',
      ],
      0.6,
      1.52,
      rng
    );
    return queue;
  }

  if (waveNum === 14) {
    pushPatternQueue(
      queue,
      [
        'armored', 'spitter', 'fast', 'armored', 'spitter',
        'fast', 'spitter', 'armored', 'fast', 'spitter',
        'armored', 'fast', 'spitter', 'armored', 'spitter',
        'fast', 'armored', 'spitter',
      ],
      0.6,
      1.45,
      rng
    );
    return queue;
  }

  if (waveNum >= maxWaves) {
    // Gelombang Final (Puncak): Raja Termul Ketiga (Kaisar Final — Bom Lumpur 3 Jalur) + Pasukan Elit Penuh!
    const bossRow = Math.floor(rng() * ROWS);
    queue.push({ type: 'boss', row: bossRow, delay: 1.5 });
    pushPatternQueue(
      queue,
      [
        'armored', 'spitter', 'fast', 'armored', 'spitter',
        'fast', 'spitter', 'armored', 'fast', 'spitter',
        'armored', 'fast', 'spitter', 'armored', 'spitter', 'fast',
      ],
      2.1,
      1.5,
      rng
    );
    return queue;
  }

  if (waveNum >= 15) {
    // Gelombang lanjutan 15..24 bila admin menaikkan maxWaves di dashboard
    const extraPattern: EnemyKind[] = [
      'armored', 'spitter', 'fast', 'armored', 'spitter',
      'fast', 'spitter', 'armored', 'fast', 'spitter',
      'armored', 'fast', 'spitter', 'armored', 'spitter', 'fast', 'armored', 'spitter',
    ];
    pushPatternQueue(queue, extraPattern, 0.6, 1.38, rng);
    return queue;
  }

  // Gelombang 1–4: Kawanan Kodok Termul Lincah (dengan skill Cambuk Lendir Mini mulai Gel. 3)
  const count = 3 + waveNum * 2;
  const interval = Math.max(3.8, 9.0 - waveNum * 1.1);
  const rowPool = shuffleLanes(rng);
  for (let i = 0; i < count; i++) {
    queue.push({
      type: 'termul',
      row: rowPool[i % ROWS],
      delay: i * interval,
    });
  }
  return queue;
}

export function calculateSunPointsAward(
  sunPointsEarnedThisWave: number,
  maxPerWave: number = MAX_SUN_POINTS_PER_WAVE,
  sunScoreValue: number = SUN_SCORE_VALUE
): number {
  const remainingQuota = Math.max(0, maxPerWave - sunPointsEarnedThisWave);
  return Math.min(Math.max(0, sunScoreValue), remainingQuota);
}

export function calculateWinBonus(sunRemaining: number): number {
  return 800 + Math.max(0, Math.round(sunRemaining)) * 2;
}

export function detectPlayerDeviceType(
  userAgent?: string,
  viewportWidth?: number,
  maxTouchPoints?: number
): PlayerDeviceType {
  const ua = (
    userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  ).toLowerCase();
  const width =
    viewportWidth ??
    (typeof window !== 'undefined'
      ? Math.min(window.innerWidth || 0, window.screen?.width || window.innerWidth || 0) ||
        window.innerWidth
      : 1280);
  const touchPoints =
    maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0);

  const isTabletUa =
    /ipad|tablet|playbook|silk/.test(ua) ||
    (/android/.test(ua) && !/mobile/.test(ua)) ||
    (/macintosh/.test(ua) && touchPoints > 1);
  if (isTabletUa) return 'tablet';

  const isPhoneUa =
    /iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|iemobile|\bmobile\b/.test(
      ua
    );
  if (isPhoneUa) return 'smartphone';

  if (touchPoints > 0 && width > 0) {
    if (width < 640) return 'smartphone';
    if (width <= 1180) return 'tablet';
  }

  return 'desktop';
}

export function formatDeviceBadge(deviceType?: PlayerDeviceType | string): string {
  if (deviceType === 'smartphone') return '📱 Smartphone';
  if (deviceType === 'tablet') return '📲 Tablet';
  if (deviceType === 'desktop') return '💻 Desktop';
  return '';
}

export function mergeLocalLeaderboard(
  currentList: LeaderboardEntry[],
  run: GameRunSummary,
  nowIso: string = new Date().toISOString()
): LeaderboardEntry[] {
  const cleanName = sanitizeGuardName(run.guardName) || 'Penjaga';
  const key = cleanName.toLowerCase();
  const nextList = currentList.map((item) => ({ ...item }));
  const existingIdx = nextList.findIndex((item) => item.guardName.toLowerCase() === key);
  const runDevice = run.deviceType;

  if (existingIdx !== -1) {
    const prev = nextList[existingIdx];
    const nextGamesPlayed = prev.gamesPlayed + 1;
    const nextGamesWon = prev.gamesWon + (run.won ? 1 : 0);
    const prevLosses =
      typeof prev.gamesLost === 'number'
        ? prev.gamesLost
        : Math.max(0, prev.gamesPlayed - prev.gamesWon);
    const nextGamesLost = Math.min(nextGamesPlayed, prevLosses + (run.won ? 0 : 1));
    nextList[existingIdx] = {
      ...prev,
      guardName: cleanName,
      bestScore: Math.max(prev.bestScore, run.score),
      totalScore: prev.totalScore + run.score,
      gamesPlayed: nextGamesPlayed,
      gamesWon: nextGamesWon,
      gamesLost: nextGamesLost,
      deviceType: runDevice || prev.deviceType || detectPlayerDeviceType(),
      bestWave: Math.max(prev.bestWave, run.wave),
      lastScore: run.score,
      lastWon: run.won,
      lastWave: run.wave,
      updatedAt: nowIso,
    };
  } else {
    nextList.push({
      id: `local-${key}`,
      guardName: cleanName,
      bestScore: run.score,
      totalScore: run.score,
      gamesPlayed: 1,
      gamesWon: run.won ? 1 : 0,
      gamesLost: run.won ? 0 : 1,
      deviceType: runDevice || detectPlayerDeviceType(),
      bestWave: run.wave,
      lastScore: run.score,
      lastWon: run.won,
      lastWave: run.wave,
      updatedAt: nowIso,
      isCloud: false,
    });
  }

  return nextList
    .sort((a, b) => b.bestScore - a.bestScore || b.gamesWon - a.gamesWon)
    .slice(0, 20);
}

export function formatLeaderboardTimeLabel(isoTimestamp: string, nowMs: number = Date.now()): string {
  if (!isoTimestamp) return '';
  const ts = Date.parse(isoTimestamp);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.floor((nowMs - ts) / 1000);
  if (diffSec >= 0 && diffSec < 60) return 'Baru saja';
  if (diffSec >= 60 && diffSec < 3600) return `${Math.floor(diffSec / 60)} mnt lalu`;
  if (diffSec >= 3600 && diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
  if (diffSec >= 86400 && diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)} hr lalu`;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ts));
  } catch {
    return isoTimestamp.slice(0, 10);
  }
}

