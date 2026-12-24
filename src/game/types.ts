export type PlantType = 'sunflower' | 'peashooter' | 'wallnut' | 'bomb';
export type ToolSelection = PlantType | 'shovel' | null;
export type GamePhase = 'menu' | 'playing' | 'won' | 'lost';
export type EnemyKind = 'termul' | 'armored' | 'fast' | 'spitter' | 'boss';

export type PosterVariant =
  | 'auto'
  | 'victory_sawit'
  | 'defeat_kuda'
  | 'duel_15_wave'
  | 'invite_play'
  | 'invite_challenge'
  | 'neutral_squad'
  | 'strategy_bom'
  | 'spotlight_boss'
  | 'record_trophy'
  | 'kenal_termuwo';

export interface PlantConfigItem {
  name: string;
  cost: number;
  hp: number;
  sunInterval?: number;
  shootInterval?: number;
  fuse?: number;
}

export interface Plant {
  type: PlantType;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  shootTimer: number;
  sunTimer: number;
  fuseTimer: number;
  recoil: number;
  animPhase: number;
}

export interface Enemy {
  type: EnemyKind;
  isBoss: boolean;
  isFinalBoss?: boolean;
  bossTier?: 1 | 2 | 3;
  row: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  colsPerSec: number;
  dmg: number;
  biteCount: number;
  biteTimer: number;
  spitTimer: number;
  spitWindup: number;
  walkPhase: number;
  hitFlash: number;
  isBlocking?: boolean;
}

export interface Projectile {
  row: number;
  x: number;
  y: number;
  colsPerSec: number;
  dmg: number;
  radius: number;
}

export interface EnemyProjectile {
  row: number;
  x: number;
  y: number;
  colsPerSec: number;
  dmg: number;
  radius: number;
  fromBoss?: boolean;
  sourceKind?: EnemyKind;
}

export interface SunItem {
  x: number;
  y: number;
  targetY: number;
  vy: number;
  fromPlant: boolean;
  radius: number;
  value: number;
  life: number;
  autoDelay: number;
  magnetized: boolean;
  collected: boolean;
  pulse: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface Mower {
  row: number;
  x: number;
  y: number;
  active: boolean;
  used: boolean;
  hijacked?: boolean;
  colsPerSec: number;
}

export interface SpawnQueueItem {
  type: EnemyKind;
  row: number;
  delay: number;
}

export interface BreachAnimation {
  enemy: Enemy;
  mower: Mower | null;
  timer: number;
  isBoss: boolean;
}

export interface ScoreBreakdown {
  sunPoints: number;
  enemyPoints: number;
  wavePoints: number;
  bonusPoints: number;
}

export type PlayerDeviceType = 'desktop' | 'tablet' | 'smartphone';

export interface LeaderboardEntry {
  id: string;
  guardName: string;
  bestScore: number;
  totalScore: number;
  gamesPlayed: number;
  gamesWon: number;
  gamesLost?: number;
  deviceType?: PlayerDeviceType;
  bestWave: number;
  lastScore: number;
  lastWon: boolean;
  lastWave: number;
  updatedAt: string;
  isCloud?: boolean;
}

export interface GameRunSummary {
  id?: string;
  guardName: string;
  score: number;
  breakdown: ScoreBreakdown;
  sunRemaining: number;
  won: boolean;
  lostToBoss: boolean;
  wave: number;
  durationSeconds: number;
  plantsBuilt: number;
  enemiesDefeated: number;
  deviceType?: PlayerDeviceType;
  createdAt?: string;
}

export interface PlayerSettings {
  lastGuardName: string;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  autoSunEnabled: boolean;
}

export interface HudSnapshot {
  sun: number;
  score: number;
  wave: number;
  isPrepPhase: boolean;
  prepTimeRemaining: number;
  enemiesRemaining: number;
  isPaused: boolean;
  selectedPlant: ToolSelection;
  waveAnnouncementText: string;
  waveBannerVisible: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossVisible: boolean;
  bossLabel: string;
}
