import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import {
  NativeBannerSlot,
  PopUnderAdLoader,
  SmartLinkSponsorButton,
  SocialBarAdLoader,
} from './components/AdSlots';
import { MenuPortal } from './components/MenuPortal';
import {
  EndGameConfirmModal,
  HelpModal,
  LeaderboardList,
  LeaderboardModal,
} from './components/Modals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShovelIcon } from './components/ShovelIcon';
import { TrackingScripts, emitTrackingEvent } from './components/TrackingScripts';
import {
  flushPendingCloudRuns,
  recordGameRunToCloud,
  subscribeGlobalLeaderboard,
  subscribePublicAppConfig,
  subscribeRecentLeaderboard,
  syncAnalyticsSessionToCloud,
} from './firebase';
import {
  getJakartaDateKey,
  mapTimezoneToRegionLabel,
  type AnalyticsSessionRecord,
  type AnalyticsStage,
} from './game/analytics';
import { CozyAudioEngine } from './game/audio';
import {
  DEFAULT_RUNTIME_CONFIG,
  sanitizeRuntimeConfig,
  type AppRuntimeConfig,
} from './game/config';
import {
  POSTER_PRESET_OPTIONS,
  buildShareCopy,
  generateSharePoster,
  resolvePosterVariant,
} from './game/poster';
import { renderGardenFrame } from './game/renderer';
import {
  buildChallengeUrl,
  parseChallengeFromSearch,
  type FriendChallenge,
} from './game/share';
import {
  COLS,
  MAX_WAVES,
  PLANT_CONFIG,
  PREP_DURATION,
  ROWS,
  SUN_ENERGY_VALUE,
  buildWaveQueue,
  calculateSunPointsAward,
  calculateWinBonus,
  canEnemySpitAtTarget,
  detectPlayerDeviceType,
  getBgmStageForWave,
  getBossTierForWave,
  getCombatThresholds,
  getEnemyColsPerSec,
  getEnemyMaxHp,
  getEnemyPixelSpeed,
  getEnemyScoreReward,
  getEnemySkillSpec,
  getFrogHopKinematics,
  getGridCellFromPoint,
  isBossWave,
  isForbiddenGuardName,
  sanitizeGuardName,
  validateGuardName,
} from './game/rules';
import {
  applyBackendLeaderboardEpochReset,
  enqueuePendingCloudRun,
  getGuestCloudDocId,
  hasSavedPlayerSettings,
  loadLocalLeaderboard,
  loadPlayerSettings,
  savePlayerSettings,
  saveRunToLocalLeaderboard,
} from './game/storage';
import type {
  BreachAnimation,
  Enemy,
  EnemyKind,
  EnemyProjectile,
  FloatingText,
  GamePhase,
  GameRunSummary,
  HudSnapshot,
  LeaderboardEntry,
  Mower,
  Particle,
  Plant,
  PlantType,
  PlayerSettings,
  PosterVariant,
  Projectile,
  ScoreBreakdown,
  SpawnQueueItem,
  SunItem,
  ToolSelection,
} from './game/types';
import { formatIndonesianDateTime, useIndonesianClock } from './hooks/useIndonesianClock';

interface SimulationState {
  canvasWidth: number;
  canvasHeight: number;
  cellW: number;
  cellH: number;
  gameState: GamePhase;
  isPaused: boolean;
  sun: number;
  score: number;
  scoreBreakdown: ScoreBreakdown;
  sunPointsEarnedThisWave: number;
  wave: number;
  isPrepPhase: boolean;
  prepTimeRemaining: number;
  waveBannerTimer: number;
  waveAnnouncementText: string;
  bossSpawnedThisWave: boolean;
  bossDefeatedThisWave: boolean;
  bossHeartbeatTimer: number;
  chantTimer: number;
  screenShake: number;
  hoverCell: { row: number; col: number } | null;
  selectedPlant: ToolSelection;
  plants: Plant[];
  enemies: Enemy[];
  projectiles: Projectile[];
  enemyProjectiles: EnemyProjectile[];
  suns: SunItem[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  mowers: Mower[];
  spawnQueue: SpawnQueueItem[];
  spawnTimer: number;
  skySunTimer: number;
  breachAnimation: BreachAnimation | null;
  startTimeMs: number;
  plantsBuilt: number;
  enemiesDefeated: number;
  guardName: string;
  autoSunEnabled: boolean;
}

const INITIAL_HUD: HudSnapshot = {
  sun: 150,
  score: 0,
  wave: 1,
  isPrepPhase: true,
  prepTimeRemaining: PREP_DURATION,
  enemiesRemaining: 0,
  isPaused: false,
  selectedPlant: null,
  waveAnnouncementText: '',
  waveBannerVisible: false,
  bossHp: 1000,
  bossMaxHp: 1000,
  bossVisible: false,
  bossLabel: '',
};

function createInitialSim(settings: PlayerSettings): SimulationState {
  return {
    canvasWidth: 800,
    canvasHeight: 450,
    cellW: 800 / COLS,
    cellH: 450 / ROWS,
    gameState: 'menu',
    isPaused: false,
    sun: 150,
    score: 0,
    scoreBreakdown: { sunPoints: 0, enemyPoints: 0, wavePoints: 0, bonusPoints: 0 },
    sunPointsEarnedThisWave: 0,
    wave: 1,
    isPrepPhase: true,
    prepTimeRemaining: PREP_DURATION,
    waveBannerTimer: 0,
    waveAnnouncementText: '',
    bossSpawnedThisWave: false,
    bossDefeatedThisWave: false,
    bossHeartbeatTimer: 1.6,
    chantTimer: 3.0,
    screenShake: 0,
    hoverCell: null,
    selectedPlant: null,
    plants: [],
    enemies: [],
    projectiles: [],
    enemyProjectiles: [],
    suns: [],
    particles: [],
    floatingTexts: [],
    mowers: [],
    spawnQueue: [],
    spawnTimer: 0,
    skySunTimer: 4.5,
    breachAnimation: null,
    startTimeMs: Date.now(),
    plantsBuilt: 0,
    enemiesDefeated: 0,
    guardName: settings.lastGuardName || '',
    autoSunEnabled: settings.autoSunEnabled,
  };
}

function parseCloudSyncError(err: unknown): string {
  if (!(err instanceof Error)) return 'Koneksi cloud terganggu.';
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    const msg = parsed.error || err.message;
    if (msg.toLowerCase().includes('offline') || msg.toLowerCase().includes('network')) {
      return 'Offline — tersimpan lokal & otomatis sinkron saat terhubung.';
    }
    if (msg.toLowerCase().includes('permission')) {
      return 'Izin sinkronisasi ditolak. Coba sinkronkan ulang.';
    }
    return msg;
  } catch {
    if (err.message.toLowerCase().includes('offline')) {
      return 'Offline — tersimpan lokal & otomatis sinkron saat terhubung.';
    }
    return err.message;
  }
}

export default function App() {
  const [runtimeConfig, setRuntimeConfig] = useState<AppRuntimeConfig>(DEFAULT_RUNTIME_CONFIG);
  const runtimeConfigRef = useRef<AppRuntimeConfig>(runtimeConfig);
  runtimeConfigRef.current = runtimeConfig;

  const [routeLocation, setRouteLocation] = useState<string>(() =>
    typeof window !== 'undefined' ? `${window.location.pathname}${window.location.hash}` : '/'
  );
  const isAdminRoute = routeLocation.startsWith('/admin') || routeLocation.includes('#/admin');

  const navigateToAdmin = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.history.pushState({}, '', '/admin');
    setRouteLocation(`${window.location.pathname}${window.location.hash}`);
  }, []);

  const navigateToGame = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.history.pushState({}, '', '/');
    setRouteLocation(`${window.location.pathname}${window.location.hash}`);
  }, []);

  useEffect(() => {
    const onNavChange = () => {
      setRouteLocation(`${window.location.pathname}${window.location.hash}`);
    };
    window.addEventListener('popstate', onNavChange);
    window.addEventListener('hashchange', onNavChange);
    return () => {
      window.removeEventListener('popstate', onNavChange);
      window.removeEventListener('hashchange', onNavChange);
    };
  }, []);

  const initialSettings = useRef<PlayerSettings>(loadPlayerSettings());
  const simRef = useRef<SimulationState>(createInitialSim(initialSettings.current));
  const audioRef = useRef<CozyAudioEngine | null>(null);
  if (!audioRef.current) {
    const engine = new CozyAudioEngine();
    engine.bgmEnabled = initialSettings.current.bgmEnabled;
    engine.sfxEnabled = initialSettings.current.sfxEnabled;
    engine.setPlayCondition(() => simRef.current.gameState === 'playing' && !simRef.current.isPaused);
    audioRef.current = engine;
  }

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lawnWrapperRef = useRef<HTMLElement | null>(null);
  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  const [gamePhase, setGamePhase] = useState<GamePhase>('menu');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [guardInput, setGuardInput] = useState<string>(initialSettings.current.lastGuardName);
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(initialSettings.current.bgmEnabled);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(initialSettings.current.sfxEnabled);
  const [autoSunEnabled, setAutoSunEnabled] = useState<boolean>(
    initialSettings.current.autoSunEnabled
  );

  const [helpOpen, setHelpOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [endConfirmOpen, setEndConfirmOpen] = useState(false);
  const wasPausedBeforeModalRef = useRef(false);

  const [localLeaderboard, setLocalLeaderboard] = useState<LeaderboardEntry[]>(() =>
    loadLocalLeaderboard()
  );
  const [globalLeaderboard, setGlobalLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [recentGlobalLeaderboard, setRecentGlobalLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardCloudError, setLeaderboardCloudError] = useState('');
  const [cloudSaveStatus, setCloudSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );
  const [cloudSaveErrorDetail, setCloudSaveErrorDetail] = useState('');

  const [lastRun, setLastRun] = useState<GameRunSummary | null>(null);
  const lastRunRef = useRef<GameRunSummary | null>(null);
  lastRunRef.current = lastRun;

  const [shareCopied, setShareCopied] = useState(false);
  const [shareNotice, setShareNotice] = useState('');
  const [posterVariant, setPosterVariant] = useState<PosterVariant>('auto');
  const [posterDataUrl, setPosterDataUrl] = useState('');
  const [incomingChallenge, setIncomingChallenge] = useState<FriendChallenge | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseChallengeFromSearch(window.location.search, MAX_WAVES);
  });
  const posterBlobRef = useRef<Blob | null>(null);
  const clock = useIndonesianClock();

  // Anonymized visitor & active gameplay duration analytics (tanpa PII / tebak demografi)
  const analyticsSessionIdRef = useRef<string>(
    `sess_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`
  );
  const visitStartedAtMsRef = useRef<number>(Date.now());
  const enteredNameFlagRef = useRef<boolean>(false);
  const startedGameFlagRef = useRef<boolean>(false);
  const completedGameFlagRef = useRef<boolean>(false);
  const gamesPlayedCountRef = useRef<number>(0);
  const gamesWonCountRef = useRef<number>(0);
  const gamesLostCountRef = useRef<number>(0);
  const playDurationSecRef = useRef<number>(0);
  const lastCloudAnalyticsSyncMsRef = useRef<number>(0);
  const analyticsGeoRef = useRef<{
    regionCountry?: string;
    regionProvince?: string;
    regionCity?: string;
    timezoneRegion: string;
    geoSource: 'proxy_header' | 'timezone_only';
  }>({
    timezoneRegion: mapTimezoneToRegionLabel(
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Jakarta'
    ),
    geoSource: 'timezone_only',
  });

  const buildAnalyticsPayload = useCallback((): AnalyticsSessionRecord => {
    const nowMs = Date.now();
    const enteredName = enteredNameFlagRef.current;
    const startedGame = startedGameFlagRef.current;
    const completedGame = completedGameFlagRef.current;
    const stage: AnalyticsStage = completedGame
      ? 'completed'
      : startedGame
      ? 'playing'
      : enteredName
      ? 'name_input'
      : 'frontpage_only';
    return {
      sessionId: analyticsSessionIdRef.current,
      dateKey: getJakartaDateKey(visitStartedAtMsRef.current),
      startedAtMs: visitStartedAtMsRef.current,
      lastSeenAtMs: nowMs,
      stage,
      enteredName,
      startedGame,
      completedGame,
      gamesPlayedCount: gamesPlayedCountRef.current,
      gamesWonCount: gamesWonCountRef.current,
      gamesLostCount: gamesLostCountRef.current,
      playDurationSec: playDurationSecRef.current,
      siteDurationSec: Math.max(0, Math.round((nowMs - visitStartedAtMsRef.current) / 1000)),
      deviceType: detectPlayerDeviceType(),
      ...analyticsGeoRef.current,
    };
  }, []);

  const sendAnalyticsSnapshot = useCallback(
    (forceCloud = false, useKeepalive = false) => {
      if (isAdminRoute || typeof window === 'undefined') return;
      const tz =
        typeof Intl !== 'undefined'
          ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
          : 'Asia/Jakarta';
      const payload = buildAnalyticsPayload();
      const bodyJson = JSON.stringify({ ...payload, timezone: tz });

      fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyJson,
        keepalive: useKeepalive,
      })
        .then((resp) => (resp.ok ? resp.json() : null))
        .then(
          (
            data: {
              geo?: {
                regionCountry?: string;
                regionProvince?: string;
                regionCity?: string;
                timezoneRegion: string;
                geoSource: 'proxy_header' | 'timezone_only';
              };
            } | null
          ) => {
            if (data?.geo) {
              analyticsGeoRef.current = data.geo;
            }
            const nowMs = Date.now();
            if (forceCloud || nowMs - lastCloudAnalyticsSyncMsRef.current >= 25000) {
              lastCloudAnalyticsSyncMsRef.current = nowMs;
              void syncAnalyticsSessionToCloud(buildAnalyticsPayload());
            }
          }
        )
        .catch(() => {
          // Offline atau server belum siap: tetap coba cloud bila sinkron paksa
          const nowMs = Date.now();
          if (forceCloud || nowMs - lastCloudAnalyticsSyncMsRef.current >= 25000) {
            lastCloudAnalyticsSyncMsRef.current = nowMs;
            void syncAnalyticsSessionToCloud(buildAnalyticsPayload());
          }
        });
    },
    [buildAnalyticsPayload, isAdminRoute]
  );

  const applyRuntimeConfigUpdate = useCallback((nextRaw: AppRuntimeConfig) => {
    const clean = sanitizeRuntimeConfig(nextRaw, DEFAULT_RUNTIME_CONFIG);
    setRuntimeConfig((prev) => {
      const prevTs = Date.parse(prev.updatedAt || '') || 0;
      const nextTs = Date.parse(clean.updatedAt || '') || 0;
      return clean.configVersion > prev.configVersion ||
        (clean.configVersion === prev.configVersion && nextTs >= prevTs)
        ? clean
        : prev;
    });
    if (!hasSavedPlayerSettings()) {
      setAutoSunEnabled(clean.gameplay.defaultAutoSun);
      simRef.current.autoSunEnabled = clean.gameplay.defaultAutoSun;
      setBgmEnabled(clean.gameplay.defaultBgmEnabled);
      setSfxEnabled(clean.gameplay.defaultSfxEnabled);
      if (audioRef.current) {
        audioRef.current.bgmEnabled = clean.gameplay.defaultBgmEnabled;
        audioRef.current.sfxEnabled = clean.gameplay.defaultSfxEnabled;
      }
    }
    if (clean.leaderboardResetEpoch > 0 && applyBackendLeaderboardEpochReset(clean.leaderboardResetEpoch)) {
      setLocalLeaderboard([]);
    } else {
      setLocalLeaderboard(loadLocalLeaderboard(clean.forbiddenNames));
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadServerConfig = async () => {
      try {
        const resp = await fetch('/api/config', { cache: 'no-store' });
        if (!resp.ok) return;
        const data = (await resp.json()) as { config?: AppRuntimeConfig };
        if (active && data.config) {
          applyRuntimeConfigUpdate(data.config);
        }
      } catch {
        // Offline / static fallback tetap menggunakan DEFAULT_RUNTIME_CONFIG
      }
    };
    void loadServerConfig();

    const unsubConfig = subscribePublicAppConfig((cloudCfg) => {
      if (active) {
        applyRuntimeConfigUpdate(cloudCfg);
      }
    });

    return () => {
      active = false;
      unsubConfig();
    };
  }, [applyRuntimeConfigUpdate]);

  // Catat kunjungan awal, detik aktif bermain, dan sinkronisasi saat keluar halaman
  useEffect(() => {
    if (isAdminRoute) return;
    sendAnalyticsSnapshot(true);

    const intervalId = window.setInterval(() => {
      const s = simRef.current;
      if (s.gameState === 'playing' && !s.isPaused) {
        playDurationSecRef.current += 1;
        if (playDurationSecRef.current % 20 === 0) {
          sendAnalyticsSnapshot(playDurationSecRef.current % 60 === 0);
        }
      }
    }, 1000);

    const onVisibilityOrHide = () => {
      if (document.visibilityState === 'hidden') {
        sendAnalyticsSnapshot(true, true);
      }
    };
    const onPageHide = () => {
      sendAnalyticsSnapshot(true, true);
    };

    document.addEventListener('visibilitychange', onVisibilityOrHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityOrHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [isAdminRoute, sendAnalyticsSnapshot]);

  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < window.innerHeight && window.innerWidth < 720;
  });
  const [orientationHint, setOrientationHint] = useState('');

  useEffect(() => {
    if (!lastRun) {
      setPosterVariant('auto');
    } else {
      setPosterVariant(resolvePosterVariant(lastRun, 'auto'));
    }
  }, [lastRun]);

  useEffect(() => {
    let cancelled = false;
    if (!lastRun) {
      setPosterDataUrl('');
      posterBlobRef.current = null;
      return () => {
        cancelled = true;
      };
    }

    const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://termuwo.app';
    const finishedStamp = lastRun.createdAt
      ? formatIndonesianDateTime(new Date(lastRun.createdAt)).fullLabel
      : clock.fullLabel;
    void generateSharePoster(lastRun, shareUrl, posterVariant, finishedStamp).then(
      ({ dataUrl, blob }) => {
        if (cancelled) return;
        setPosterDataUrl(dataUrl);
        posterBlobRef.current = blob;
      }
    );

    return () => {
      cancelled = true;
    };
  }, [lastRun, posterVariant]);

  const settingsRef = useRef<PlayerSettings>(initialSettings.current);
  settingsRef.current = {
    lastGuardName: sanitizeGuardName(guardInput) || settingsRef.current.lastGuardName,
    bgmEnabled,
    sfxEnabled,
    autoSunEnabled,
  };

  useEffect(() => {
    let stateLabel = 'title';
    if (gamePhase === 'playing') {
      stateLabel = hud.isPaused ? 'paused' : 'playing';
    } else if (gamePhase === 'won' || gamePhase === 'lost') {
      stateLabel = 'gameover';
    }
    document.body.dataset.state = stateLabel;
  }, [gamePhase, hud.isPaused]);

  const syncHud = useCallback(() => {
    const s = simRef.current;
    const boss = s.enemies.find((e) => e.isBoss);
    const next: HudSnapshot = {
      sun: s.sun,
      score: s.score,
      wave: s.wave,
      isPrepPhase: s.isPrepPhase,
      prepTimeRemaining: Math.ceil(Math.max(0, s.prepTimeRemaining)),
      enemiesRemaining: s.enemies.length + s.spawnQueue.length,
      isPaused: s.isPaused,
      selectedPlant: s.selectedPlant,
      waveAnnouncementText: s.waveAnnouncementText,
      waveBannerVisible:
        s.gameState === 'playing' && s.waveBannerTimer > 0 && Boolean(s.waveAnnouncementText),
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1000,
      bossVisible: Boolean(boss) && s.gameState === 'playing',
      bossLabel: boss
        ? boss.bossTier === 3
          ? '🐸👑 RAJA TERMUL KAISAR (GEL. 15)'
          : boss.bossTier === 2
          ? '🐸👑 RAJA TERMUL AMUK (GEL. 10)'
          : '🐸👑 RAJA TERMUL (GEL. 5)'
        : '',
    };

    setHud((prev) => {
      if (
        prev.sun === next.sun &&
        prev.score === next.score &&
        prev.wave === next.wave &&
        prev.isPrepPhase === next.isPrepPhase &&
        prev.prepTimeRemaining === next.prepTimeRemaining &&
        prev.enemiesRemaining === next.enemiesRemaining &&
        prev.isPaused === next.isPaused &&
        prev.selectedPlant === next.selectedPlant &&
        prev.waveAnnouncementText === next.waveAnnouncementText &&
        prev.waveBannerVisible === next.waveBannerVisible &&
        prev.bossHp === next.bossHp &&
        prev.bossMaxHp === next.bossMaxHp &&
        prev.bossVisible === next.bossVisible &&
        prev.bossLabel === next.bossLabel
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const syncRunToCloud = useCallback(async (runSummary: GameRunSummary) => {
    const blocked = runtimeConfigRef.current.forbiddenNames;
    if (isForbiddenGuardName(runSummary.guardName, blocked)) {
      setCloudSaveStatus('error');
      setCloudSaveErrorDetail('Nama tidak diperbolehkan oleh admin.');
      return;
    }
    setCloudSaveStatus('saving');
    setCloudSaveErrorDetail('');
    try {
      await recordGameRunToCloud(runSummary, blocked);
      setCloudSaveStatus('saved');
    } catch (err) {
      enqueuePendingCloudRun(runSummary, blocked);
      setCloudSaveStatus('error');
      setCloudSaveErrorDetail(parseCloudSyncError(err));
    }
  }, []);

  // Public Global Cloud Leaderboard (otomatis tanpa login) & Auto-Flush Offline Queue
  useEffect(() => {
    const unsubLeaderboard = subscribeGlobalLeaderboard(
      (entries) => {
        setGlobalLeaderboard(entries);
        setLeaderboardCloudError('');
      },
      (err) => {
        console.warn('Leaderboard listener paused:', err.message);
        setLeaderboardCloudError(parseCloudSyncError(err));
      }
    );

    const unsubRecent = subscribeRecentLeaderboard(
      (entries) => {
        setRecentGlobalLeaderboard(entries);
      },
      (err) => {
        console.warn('Recent leaderboard listener paused:', err.message);
      }
    );

    const handleRunSynced = (runId?: string) => {
      if (runId && lastRunRef.current?.id === runId) {
        setCloudSaveStatus('saved');
        setCloudSaveErrorDetail('');
      }
    };

    const handleOnlineFlush = () => {
      void flushPendingCloudRuns(runtimeConfigRef.current.forbiddenNames, handleRunSynced);
    };
    void flushPendingCloudRuns(runtimeConfigRef.current.forbiddenNames, handleRunSynced);
    window.addEventListener('online', handleOnlineFlush);

    return () => {
      window.removeEventListener('online', handleOnlineFlush);
      unsubLeaderboard();
      unsubRecent();
    };
  }, []);

  useEffect(() => {
    const checkViewport = () => {
      const portrait = window.innerWidth < window.innerHeight && window.innerWidth < 720;
      setIsPortraitMobile(portrait);
      if (!portrait) setOrientationHint('');
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
    };
  }, []);

  const handleRequestLandscape = () => {
    audioRef.current?.unlock();
    const orientation = screen.orientation as unknown as {
      lock?: (mode: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      void orientation.lock('landscape').catch(() => {
        setOrientationHint('📱 Putar ponselmu ke posisi mendatar (lanskap) untuk arena lebih lebar!');
        window.setTimeout(() => setOrientationHint(''), 3600);
      });
    } else {
      setOrientationHint('📱 Putar ponselmu ke posisi mendatar (lanskap) untuk arena lebih lebar!');
      window.setTimeout(() => setOrientationHint(''), 3600);
    }
  };

  useEffect(() => {
    const winObj = window as unknown as {
      __termulAudioDiagnostics?: () => { state: string; warmedUp: boolean; bgmActive: boolean };
    };
    winObj.__termulAudioDiagnostics = () =>
      audioRef.current?.getDiagnostics() || {
        state: 'uninitialized',
        warmedUp: false,
        bgmActive: false,
      };
    return audioRef.current?.bindGlobalUnlock();
  }, []);

  const addScore = (points: number, category: keyof ScoreBreakdown) => {
    const s = simRef.current;
    s.score += points;
    s.scoreBreakdown[category] += points;
  };

  const createParticles = (x: number, y: number, color: string, count = 6) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 40 + Math.random() * 75;
      s.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 20,
        radius: 3 + Math.random() * 3,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  };

  const addFloatingText = (x: number, y: number, text: string, color = '#5C4D3C', size = 12) => {
    simRef.current.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      life: 0.95,
      maxLife: 0.95,
    });
  };

  const spawnSun = (x: number, y: number, targetY: number, fromPlant = false) => {
    const gp = runtimeConfigRef.current.gameplay;
    simRef.current.suns.push({
      x,
      y,
      targetY,
      vy: fromPlant ? -55 : 42,
      fromPlant,
      radius: 17,
      value: gp.sunEnergyValue || SUN_ENERGY_VALUE,
      life: 11.0,
      autoDelay: 0.35,
      magnetized: false,
      collected: false,
      pulse: Math.random() * Math.PI * 2,
    });
  };

  const collectSunItem = (sItem: SunItem) => {
    if (!sItem || sItem.collected) return;
    const s = simRef.current;
    const gp = runtimeConfigRef.current.gameplay;
    sItem.collected = true;
    s.sun += sItem.value;
    const pts = calculateSunPointsAward(
      s.sunPointsEarnedThisWave,
      gp.maxSunPointsPerWave,
      gp.sunScoreValue
    );
    if (pts > 0) {
      s.sunPointsEarnedThisWave += pts;
      addScore(pts, 'sunPoints');
    }
    audioRef.current?.playSun();
    createParticles(sItem.x, sItem.y, '#F0C85A', 7);
    addFloatingText(sItem.x, sItem.y - 10, `+${sItem.value} 🌾`, '#B88924', 12);
    if (pts > 0) {
      addFloatingText(sItem.x, sItem.y + 8, `+${pts} ⭐`, '#7A5C2E', 11);
    }
    syncHud();
  };

  const handleEnemyDefeated = (enemy: Enemy, index: number) => {
    const s = simRef.current;
    const maxWavesCfg = runtimeConfigRef.current.gameplay.maxWaves || MAX_WAVES;
    s.enemies.splice(index, 1);
    s.enemiesDefeated += 1;
    const reward = getEnemyScoreReward(enemy.type, s.wave, maxWavesCfg);
    addScore(reward, 'enemyPoints');

    if (enemy.isBoss) {
      s.bossDefeatedThisWave = true;
      audioRef.current?.playBossDefeat();
      const postBossStage = getBgmStageForWave(s.wave, maxWavesCfg, true);
      audioRef.current?.setBGMState('normal', postBossStage);
      createParticles(enemy.x, enemy.y, '#C9423B', 22);
      createParticles(enemy.x, enemy.y, '#E8B948', 16);
      addFloatingText(
        enemy.x,
        enemy.y - 24,
        `🐸👑 RAJA TERMUL TUMBANG! +${reward} ⭐`,
        '#8C6D3B',
        14
      );
    } else if (enemy.type === 'spitter') {
      createParticles(enemy.x, enemy.y, '#9BE85D', 12);
      addFloatingText(enemy.x, enemy.y - 16, `+${reward} ⭐`, '#5B4B8A', 12);
    } else if (enemy.type === 'armored') {
      createParticles(enemy.x, enemy.y, '#5D6482', 12);
      addFloatingText(enemy.x, enemy.y - 16, `+${reward} ⭐`, '#4B5E8C', 12);
    } else if (enemy.type === 'fast') {
      createParticles(enemy.x, enemy.y, '#E89B2D', 12);
      addFloatingText(enemy.x, enemy.y - 16, `+${reward} ⭐`, '#BA6A14', 12);
    } else {
      createParticles(enemy.x, enemy.y, '#537A48', 10);
      addFloatingText(enemy.x, enemy.y - 16, `+${reward} ⭐`, '#5E8F55', 12);
    }
    syncHud();
  };

  const detonateBomb = (bombPlant: Plant) => {
    const s = simRef.current;
    const bombDmg = runtimeConfigRef.current.gameplay.bombDamage || 350;
    const centerX = bombPlant.x + bombPlant.w / 2;
    const centerY = bombPlant.y + bombPlant.h / 2;
    audioRef.current?.playExplosion();
    s.screenShake = 11;

    createParticles(centerX, centerY, '#E06448', 18);
    createParticles(centerX, centerY, '#F0C85A', 14);
    addFloatingText(centerX, centerY - 14, 'DUARRR! 💥', '#B84A42', 15);

    for (let i = s.enemies.length - 1; i >= 0; i--) {
      const e = s.enemies[i];
      const inRowRange = Math.abs(e.row - bombPlant.row) <= 1;
      const inColRange = Math.abs(e.x - centerX) <= s.cellW * 1.65;
      if (inRowRange && inColRange) {
        e.hp -= bombDmg;
        e.hitFlash = 0.25;
        if (e.hp <= 0) {
          handleEnemyDefeated(e, i);
        } else {
          addFloatingText(e.x, e.y - 20, `-${bombDmg} 💥`, '#B84A42', 13);
          syncHud();
        }
      }
    }
  };

  const endGame = useCallback(
    (won: boolean, lostToBoss = false) => {
      const s = simRef.current;
      if (s.gameState !== 'playing') return;
      s.gameState = won ? 'won' : 'lost';
      s.breachAnimation = null;
      s.selectedPlant = null;
      audioRef.current?.stopBGM();

      if (won) {
        const winBonus = calculateWinBonus(s.sun);
        addScore(winBonus, 'bonusPoints');
        audioRef.current?.playWin();
      } else {
        audioRef.current?.playLose();
      }

      const durationSeconds = Math.max(1, Math.round((Date.now() - s.startTimeMs) / 1000));
      const runSummary: GameRunSummary = {
        id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        guardName: s.guardName || 'Penjaga',
        score: Math.round(s.score),
        breakdown: { ...s.scoreBreakdown },
        sunRemaining: Math.round(s.sun),
        won,
        lostToBoss,
        wave: s.wave,
        durationSeconds,
        plantsBuilt: s.plantsBuilt,
        enemiesDefeated: s.enemiesDefeated,
        deviceType: detectPlayerDeviceType(),
        createdAt: new Date().toISOString(),
      };

      const updatedLocal = saveRunToLocalLeaderboard(
        runSummary,
        runtimeConfigRef.current.forbiddenNames
      );
      setLocalLeaderboard(updatedLocal);
      setLastRun(runSummary);
      lastRunRef.current = runSummary;
      setShareCopied(false);
      setGamePhase(s.gameState);
      syncHud();

      completedGameFlagRef.current = true;
      if (won) {
        gamesWonCountRef.current += 1;
      } else {
        gamesLostCountRef.current += 1;
      }
      sendAnalyticsSnapshot(true);
      emitTrackingEvent(won ? 'game_win' : 'game_lose', {
        wave: s.wave,
        score: Math.round(s.score),
        duration_sec: durationSeconds,
        device_type: runSummary.deviceType || 'desktop',
      });

      void syncRunToCloud(runSummary);
    },
    [sendAnalyticsSnapshot, syncHud, syncRunToCloud]
  );

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const winObj = window as unknown as {
      __termulDevEndGame?: (won: boolean, lostToBoss?: boolean) => void;
    };
    winObj.__termulDevEndGame = (won: boolean, lostToBoss = false) => {
      endGame(won, lostToBoss);
    };
    return () => {
      delete winObj.__termulDevEndGame;
    };
  }, [endGame]);

  const triggerGardenBreach = (enemy: Enemy, rowMower: Mower | null) => {
    const s = simRef.current;
    if (s.breachAnimation) return;

    let hijackMower: Mower | null = null;
    if (rowMower && !rowMower.used) {
      rowMower.hijacked = true;
      rowMower.active = false;
      rowMower.used = false;
      hijackMower = rowMower;
    }

    s.breachAnimation = {
      enemy,
      mower: hijackMower,
      timer: 1.75,
      isBoss: Boolean(enemy.isBoss),
    };

    s.screenShake = 10;
    audioRef.current?.stopBGM();
    if (enemy.isBoss) {
      audioRef.current?.playBossWarning();
      addFloatingText(
        enemy.x + 28,
        enemy.y - 34,
        hijackMower ? '🐎👑 Raja Termul Menunggangi Kuda Prabowo!' : '🐸👑 Raja Termul Menjebol Kebun!',
        '#B84A42',
        13
      );
    } else {
      audioRef.current?.playMower();
      addFloatingText(
        enemy.x + 28,
        enemy.y - 30,
        hijackMower ? '🐎🐸 Kodok Lincah Menerobos Kuda Prabowo!' : '🚨 Kebun Ditembus Kodok Termul!',
        '#B84A42',
        13
      );
    }
  };

  const spawnEnemy = (type: EnemyKind, row: number) => {
    const s = simRef.current;
    const gp = runtimeConfigRef.current.gameplay;
    const maxWavesCfg = gp.maxWaves || MAX_WAVES;
    const safeRow = Math.max(0, Math.min(ROWS - 1, row));
    const isBoss = type === 'boss';
    const bossTier = isBoss ? getBossTierForWave(s.wave, maxWavesCfg) : undefined;
    const isFinalBoss = isBoss && s.wave >= maxWavesCfg;
    const hp = getEnemyMaxHp(type, s.wave, gp.enemyHpScale, maxWavesCfg);
    const colsPerSec = getEnemyColsPerSec(type, s.wave, gp.enemySpeedScale, maxWavesCfg);
    const skill = getEnemySkillSpec(type, s.wave, maxWavesCfg);

    s.enemies.push({
      type,
      isBoss,
      isFinalBoss,
      bossTier,
      row: safeRow,
      x: s.canvasWidth + (isBoss ? 35 : 20),
      y: safeRow * s.cellH + s.cellH * 0.5,
      hp,
      maxHp: hp,
      colsPerSec,
      dmg: skill.biteDmg,
      biteCount: 0,
      biteTimer: 0,
      spitTimer: skill.canRangedSkill
        ? skill.rangedCooldown * (0.55 + Math.random() * 0.35)
        : 0,
      spitWindup: 0,
      walkPhase: isBoss ? 0.4 : Math.random() * Math.PI * 2,
      hitFlash: 0,
      isBlocking: false,
    });

    if (isBoss) {
      s.bossSpawnedThisWave = true;
      audioRef.current?.playFrogCroak(true);
    } else if (s.enemies.length <= 2 || Math.random() < 0.4) {
      audioRef.current?.playFrogCroak(false);
    }
    syncHud();
  };

  const startWave = (waveNum: number) => {
    const s = simRef.current;
    const maxWavesCfg = runtimeConfigRef.current.gameplay.maxWaves || MAX_WAVES;
    s.wave = waveNum;
    s.isPrepPhase = false;
    s.sunPointsEarnedThisWave = 0;
    s.bossSpawnedThisWave = false;
    s.bossDefeatedThisWave = false;
    s.bossHeartbeatTimer = 1.4;

    const bossWave = isBossWave(waveNum, maxWavesCfg);
    const bgmStage = getBgmStageForWave(waveNum, maxWavesCfg, false);
    if (waveNum >= maxWavesCfg) {
      s.waveAnnouncementText = `🔥 GELOMBANG FINAL (${maxWavesCfg}/${maxWavesCfg}): Raja Termul Ketiga (Kaisar Bom Lumpur 3 Jalur) & Pasukan Elit!`;
      s.waveBannerTimer = 5.4;
      audioRef.current?.playBossWarning();
      audioRef.current?.setBGMState('boss', bgmStage);
      s.screenShake = 12;
    } else if (waveNum === 10) {
      s.waveAnnouncementText = `🔥 Gelombang 10/${maxWavesCfg}: Raja Termul Kedua (Amuk Ganda 2 Jalur) Muncul di Jalur Acak!`;
      s.waveBannerTimer = 5.0;
      audioRef.current?.playBossWarning();
      audioRef.current?.setBGMState('boss', bgmStage);
      s.screenShake = 10;
    } else if (waveNum === 5) {
      s.waveAnnouncementText = `⚠️ Gelombang 5/${maxWavesCfg}: Raja Termul Pertama Muncul di Jalur Acak!`;
      s.waveBannerTimer = 4.8;
      audioRef.current?.playBossWarning();
      audioRef.current?.setBGMState('boss', bgmStage);
      s.screenShake = 9;
    } else {
      const waveNames: Record<number, string> = {
        1: `🌊 Gelombang 1/${maxWavesCfg}: Kawanan Kodok Termul Lincah Mulai Melompat!`,
        2: `🌊 Gelombang 2/${maxWavesCfg}: Pasukan Kodok Termul Lincah Mendekat!`,
        3: `🧪 Gelombang 3/${maxWavesCfg}: Kodok Lincah Aktifkan Skill Cambuk Lendir Mini!`,
        4: `💥 Gelombang 4/${maxWavesCfg}: Kawanan Besar Kodok Termul dengan Terkaman Hantam!`,
        6: `🛡️ Gelombang 6/${maxWavesCfg}: Kodok Zirah Baja Hadir dengan Hantaman Perisai!`,
        7: `⚡ Gelombang 7/${maxWavesCfg}: Kodok Kilat Bersenjata Bola Petir & Lompatan Cepat!`,
        8: `🧪 Gelombang 8/${maxWavesCfg}: Kodok Sembur Bersenjata Bola Lumpur Jarak Jauh!`,
        9: `💥 Gelombang 9/${maxWavesCfg}: Serangan Kombinasi Sembur, Kilat & Zirah!`,
        11: `⚔️ Gelombang 11/${maxWavesCfg}: Kodok Sembur Aktifkan Tembakan Ganda Beruntun!`,
        12: `🌪️ Gelombang 12/${maxWavesCfg}: Gelombang Elit Ganda Menghujani Pertahanan!`,
        13: `⚡🧪 Gelombang 13/${maxWavesCfg}: Badai Petir Kilat & Lumpur Beracun di 5 Jalur!`,
        14: `🔥 Gelombang 14/${maxWavesCfg}: Pawai Pasukan Elit Penuh Sebelum Raja Final!`,
      };
      s.waveAnnouncementText =
        waveNames[waveNum] || `🌊 Gelombang ${waveNum}/${maxWavesCfg}: Serangan Kodok Termul!`;
      s.waveBannerTimer = 3.9;
      audioRef.current?.playWaveChant(bossWave ? 3 : 2);
      audioRef.current?.setBGMState('normal', bgmStage);
    }

    s.spawnQueue = buildWaveQueue(waveNum, Math.random, maxWavesCfg);
    s.spawnTimer = s.spawnQueue.length ? s.spawnQueue[0].delay : 1.0;
    emitTrackingEvent('wave_reached', { wave: waveNum, max_waves: maxWavesCfg });
    syncHud();
  };

  const startGame = useCallback(
    (overrideName?: string) => {
      if (runtimeConfigRef.current.maintenanceMode) return;
      const candidate = overrideName !== undefined ? overrideName : guardInput;
      const check = validateGuardName(candidate, runtimeConfigRef.current.forbiddenNames);
      if (!check.valid) {
        usernameInputRef.current?.focus();
        return;
      }

      const gp = runtimeConfigRef.current.gameplay;
      const s = simRef.current;
      s.guardName = check.name;
      setGuardInput(check.name);

      const nextSettings: PlayerSettings = {
        lastGuardName: check.name,
        bgmEnabled,
        sfxEnabled,
        autoSunEnabled,
      };
      savePlayerSettings(nextSettings);

      s.sun = gp.initialSun || 150;
      s.score = 0;
      s.scoreBreakdown = { sunPoints: 0, enemyPoints: 0, wavePoints: 0, bonusPoints: 0 };
      s.sunPointsEarnedThisWave = 0;
      s.wave = 1;
      s.isPrepPhase = true;
      s.prepTimeRemaining = gp.prepDuration || PREP_DURATION;
      s.waveBannerTimer = 0;
      s.waveAnnouncementText = '';
      s.bossSpawnedThisWave = false;
      s.bossDefeatedThisWave = false;
      s.bossHeartbeatTimer = 1.6;
      s.chantTimer = 2.5;
      s.selectedPlant = null;
      s.isPaused = false;
      s.screenShake = 0;
      s.breachAnimation = null;
      s.plants = [];
      s.enemies = [];
      s.projectiles = [];
      s.enemyProjectiles = [];
      s.suns = [];
      s.particles = [];
      s.floatingTexts = [];
      s.mowers = [];
      s.spawnQueue = [];
      s.spawnTimer = 0;
      s.skySunTimer = 4.5;
      s.startTimeMs = Date.now();
      s.plantsBuilt = 0;
      s.enemiesDefeated = 0;

      for (let r = 0; r < ROWS; r++) {
        s.mowers.push({
          row: r,
          x: 4,
          y: r * s.cellH + s.cellH * 0.5,
          active: false,
          used: false,
          colsPerSec: gp.mowerColsPerSec || 2.7,
        });
      }

      s.gameState = 'playing';
      setGamePhase('playing');
      setEndConfirmOpen(false);
      setLastRun(null);
      lastRunRef.current = null;
      setPosterDataUrl('');
      posterBlobRef.current = null;
      setShareNotice('');
      setShareCopied(false);
      setCloudSaveStatus('idle');
      setCloudSaveErrorDetail('');
      audioRef.current?.unlock(() => {
        audioRef.current?.setBGMState('prep', 1);
        audioRef.current?.startBGM(true);
      });
      audioRef.current?.setBGMState('prep', 1);
      audioRef.current?.startBGM(true);
      audioRef.current?.playPlant();
      syncHud();

      enteredNameFlagRef.current = true;
      startedGameFlagRef.current = true;
      gamesPlayedCountRef.current += 1;
      sendAnalyticsSnapshot(true);
      emitTrackingEvent('start_game', {
        device_type: detectPlayerDeviceType(),
        max_waves: gp.maxWaves || MAX_WAVES,
      });
    },
    [autoSunEnabled, bgmEnabled, guardInput, sendAnalyticsSnapshot, sfxEnabled, syncHud]
  );

  const autostartRanRef = useRef(false);
  useEffect(() => {
    if (autostartRanRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      autostartRanRef.current = true;
      const defaultName = validateGuardName(guardInput, runtimeConfigRef.current.forbiddenNames)
        .valid
        ? guardInput
        : 'Penjaga';
      startGame(defaultName);
    }
  }, [guardInput, startGame]);

  const returnToTitleScreen = useCallback(() => {
    const s = simRef.current;
    s.gameState = 'menu';
    s.isPaused = false;
    s.selectedPlant = null;
    audioRef.current?.stopBGM();
    setEndConfirmOpen(false);
    setGamePhase('menu');
    syncHud();
  }, [syncHud]);

  const togglePause = useCallback(() => {
    const s = simRef.current;
    if (s.gameState !== 'playing') return;
    s.isPaused = !s.isPaused;
    if (!s.isPaused) {
      const maxWavesCfg = runtimeConfigRef.current.gameplay.maxWaves || MAX_WAVES;
      const bossActive =
        isBossWave(s.wave, maxWavesCfg) && !s.bossDefeatedThisWave && !s.isPrepPhase;
      const stage = getBgmStageForWave(s.wave, maxWavesCfg, s.bossDefeatedThisWave);
      audioRef.current?.setBGMState(
        s.isPrepPhase ? 'prep' : bossActive ? 'boss' : 'normal',
        stage
      );
      audioRef.current?.startBGM(true);
    } else {
      audioRef.current?.stopBGM();
    }
    syncHud();
  }, [syncHud]);

  const pauseForModal = useCallback(() => {
    const s = simRef.current;
    wasPausedBeforeModalRef.current = s.isPaused;
    if (s.gameState === 'playing' && !s.isPaused) {
      s.isPaused = true;
      audioRef.current?.stopBGM();
      syncHud();
    }
  }, [syncHud]);

  const resumeAfterModal = useCallback(() => {
    const s = simRef.current;
    if (s.gameState === 'playing' && !wasPausedBeforeModalRef.current) {
      s.isPaused = false;
      const maxWavesCfg = runtimeConfigRef.current.gameplay.maxWaves || MAX_WAVES;
      const bossActive =
        isBossWave(s.wave, maxWavesCfg) && !s.bossDefeatedThisWave && !s.isPrepPhase;
      const stage = getBgmStageForWave(s.wave, maxWavesCfg, s.bossDefeatedThisWave);
      audioRef.current?.setBGMState(
        s.isPrepPhase ? 'prep' : bossActive ? 'boss' : 'normal',
        stage
      );
      audioRef.current?.startBGM(true);
    }
    syncHud();
  }, [syncHud]);

  const openHelp = () => {
    pauseForModal();
    setHelpOpen(true);
  };

  const closeHelp = () => {
    setHelpOpen(false);
    resumeAfterModal();
  };

  const openLeaderboard = () => {
    pauseForModal();
    setLeaderboardOpen(true);
  };

  const closeLeaderboard = () => {
    setLeaderboardOpen(false);
    resumeAfterModal();
  };

  const openEndConfirm = () => {
    if (simRef.current.gameState !== 'playing') return;
    pauseForModal();
    setEndConfirmOpen(true);
  };

  const cancelEndConfirm = () => {
    setEndConfirmOpen(false);
    resumeAfterModal();
  };

  const confirmEndGame = () => {
    setEndConfirmOpen(false);
    endGame(false, false);
  };

  const getRuntimeUnitCost = useCallback((type: Exclude<ToolSelection, null>): number => {
    const gp = runtimeConfigRef.current.gameplay;
    if (type === 'sunflower') return gp.sunflowerCost;
    if (type === 'peashooter') return gp.peashooterCost;
    if (type === 'wallnut') return gp.wallnutCost;
    if (type === 'bomb') return gp.bombCost;
    return gp.shovelCost;
  }, []);

  const getRuntimeUnitHp = useCallback((type: PlantType): number => {
    const gp = runtimeConfigRef.current.gameplay;
    if (type === 'sunflower') return gp.sunflowerHp;
    if (type === 'peashooter') return gp.peashooterHp;
    if (type === 'wallnut') return gp.wallnutHp;
    return PLANT_CONFIG[type].hp;
  }, []);

  const selectPlant = useCallback(
    (type: Exclude<ToolSelection, null>) => {
      audioRef.current?.unlock();
      const s = simRef.current;
      if (s.gameState !== 'playing' || s.isPaused) return;
      const cost = getRuntimeUnitCost(type);
      if (s.sun < cost) {
        audioRef.current?.playError();
        addFloatingText(
          s.canvasWidth * 0.5,
          36,
          `Beras kurang! Butuh ${cost} 🌾`,
          '#B84A42',
          12
        );
        return;
      }
      s.selectedPlant = s.selectedPlant === type ? null : type;
      audioRef.current?.playUiClick();
      syncHud();
    },
    [getRuntimeUnitCost, syncHud]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'Escape') {
        if (endConfirmOpen) {
          cancelEndConfirm();
          return;
        }
        if (helpOpen) {
          closeHelp();
          return;
        }
        if (leaderboardOpen) {
          closeLeaderboard();
          return;
        }
        if (simRef.current.selectedPlant) {
          simRef.current.selectedPlant = null;
          syncHud();
          return;
        }
        if (simRef.current.isPaused) {
          togglePause();
        }
        return;
      }
      if (simRef.current.gameState !== 'playing' || helpOpen || leaderboardOpen || endConfirmOpen) return;

      if (e.key === '1') selectPlant('sunflower');
      else if (e.key === '2') selectPlant('peashooter');
      else if (e.key === '3') selectPlant('wallnut');
      else if (e.key === '4') selectPlant('bomb');
      else if (e.key === '5') selectPlant('shovel');
      else if (e.key.toLowerCase() === 'p') togglePause();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = lawnWrapperRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const rect = wrapper.getBoundingClientRect();
      const s = simRef.current;
      const prevCellW = s.cellW;

      s.canvasWidth = Math.max(300, Math.floor(rect.width));
      s.canvasHeight = Math.max(150, Math.floor(rect.height));

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = s.canvasWidth * dpr;
      canvas.height = s.canvasHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      s.cellW = s.canvasWidth / COLS;
      s.cellH = s.canvasHeight / ROWS;

      s.plants.forEach((p) => {
        p.x = p.col * s.cellW;
        p.y = p.row * s.cellH;
        p.w = s.cellW;
        p.h = s.cellH;
      });

      s.enemies.forEach((e) => {
        if (prevCellW > 0) e.x = (e.x / prevCellW) * s.cellW;
        e.y = e.row * s.cellH + s.cellH * 0.5;
      });

      s.projectiles.forEach((pr) => {
        if (prevCellW > 0) pr.x = (pr.x / prevCellW) * s.cellW;
        pr.y = pr.row * s.cellH + s.cellH * 0.42;
      });

      s.enemyProjectiles.forEach((ep) => {
        if (prevCellW > 0) ep.x = (ep.x / prevCellW) * s.cellW;
        ep.y = ep.row * s.cellH + s.cellH * 0.48;
      });

      s.mowers.forEach((m) => {
        if (prevCellW > 0 && m.active) m.x = (m.x / prevCellW) * s.cellW;
        m.y = m.row * s.cellH + s.cellH * 0.5;
      });
    };

    resizeCanvas();
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(wrapper);
    window.addEventListener('resize', resizeCanvas);

    const updateSim = (dt: number) => {
      const s = simRef.current;
      if (s.gameState !== 'playing' || s.isPaused) return;

      if (s.screenShake > 0) {
        s.screenShake = Math.max(0, s.screenShake - dt * 28);
      }

      if (s.breachAnimation) {
        const anim = s.breachAnimation;
        anim.timer -= dt;
        anim.enemy.walkPhase += dt * 14;
        const speedPx = Math.max(45, s.cellW * 0.6);

        if (anim.mower) {
          anim.mower.x -= speedPx * dt;
          anim.enemy.x = anim.mower.x + 14;
          anim.enemy.y = anim.mower.y - (anim.isBoss ? 14 : 11);
          if (Math.random() < 0.45) {
            createParticles(anim.mower.x + 24, anim.mower.y - 6, '#9AA8B2', 1);
          }
        } else {
          anim.enemy.x -= speedPx * 1.1 * dt;
        }

        for (let i = s.particles.length - 1; i >= 0; i--) {
          const pt = s.particles[i];
          pt.life -= dt;
          if (pt.life <= 0) {
            s.particles.splice(i, 1);
            continue;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
        }

        for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
          const ft = s.floatingTexts[i];
          ft.life -= dt;
          if (ft.life <= 0) {
            s.floatingTexts.splice(i, 1);
            continue;
          }
          ft.y -= 18 * dt;
        }

        if (anim.timer <= 0) {
          endGame(false, anim.isBoss);
        }
        return;
      }

      if (s.waveBannerTimer > 0) {
        s.waveBannerTimer = Math.max(0, s.waveBannerTimer - dt);
        if (s.waveBannerTimer === 0) syncHud();
      }

      s.skySunTimer -= dt;
      if (s.skySunTimer <= 0) {
        s.skySunTimer = 8.5 + Math.random() * 2.5;
        const sx = s.cellW * (0.8 + Math.random() * (COLS - 1.6));
        const ty = s.cellH * (1.0 + Math.random() * (ROWS - 1.5));
        spawnSun(sx, -18, ty, false);
      }

      if (s.isPrepPhase) {
        s.prepTimeRemaining -= dt;
        if (s.prepTimeRemaining <= 0) {
          s.prepTimeRemaining = 0;
          startWave(s.wave);
        } else {
          syncHud();
        }
      } else {
        s.chantTimer -= dt;
        if (s.chantTimer <= 0 && s.enemies.length > 0) {
          s.chantTimer = 10.5;
          audioRef.current?.playWaveChant(2);
          audioRef.current?.playFrogCroak(false);
        }

        if (s.enemies.some((e) => e.isBoss)) {
          s.bossHeartbeatTimer -= dt;
          if (s.bossHeartbeatTimer <= 0) {
            const maxWavesCfg = runtimeConfigRef.current.gameplay.maxWaves || MAX_WAVES;
            s.bossHeartbeatTimer = s.wave >= maxWavesCfg ? 1.15 : 1.5;
            audioRef.current?.playBossHeartbeat();
          }
        }

        if (s.spawnQueue.length > 0) {
          s.spawnTimer -= dt;
          if (s.spawnTimer <= 0) {
            const nextSpawn = s.spawnQueue.shift()!;
            spawnEnemy(nextSpawn.type, nextSpawn.row);
            s.spawnTimer =
              s.spawnQueue.length > 0
                ? Math.max(0.6, s.spawnQueue[0].delay - nextSpawn.delay)
                : 0;
          }
        } else if (s.enemies.length === 0) {
          const gp = runtimeConfigRef.current.gameplay;
          const maxWavesCfg = gp.maxWaves || MAX_WAVES;
          const interPrepCfg = gp.interWavePrep || 10;
          const waveBonus = 150 * s.wave;
          addScore(waveBonus, 'wavePoints');
          addFloatingText(
            s.canvasWidth * 0.5,
            s.canvasHeight * 0.45,
            `Gelombang ${s.wave}/${maxWavesCfg} Selesai! +${waveBonus} ⭐`,
            '#5E8F55',
            15
          );

          if (s.wave >= maxWavesCfg) {
            endGame(true);
            return;
          } else if (s.wave === 5 || s.wave === 10) {
            const nextWave = s.wave + 1;
            s.wave = nextWave;
            s.isPrepPhase = true;
            s.prepTimeRemaining = interPrepCfg;
            s.waveAnnouncementText =
              nextWave === 6
                ? `🎉 Raja Termul Pertama Mundur! ${interPrepCfg} detik persiapan sebelum Gelombang 6–10!`
                : `🎉 Raja Termul Kedua Tumbang! ${interPrepCfg} detik persiapan menuju Gelombang 11–${maxWavesCfg}!`;
            s.waveBannerTimer = 5.5;
            audioRef.current?.setBGMState('prep', getBgmStageForWave(nextWave, maxWavesCfg, false));
            syncHud();
          } else {
            s.wave += 1;
            startWave(s.wave);
          }
        }
      }

      const activeGp = runtimeConfigRef.current.gameplay;
      for (let i = s.plants.length - 1; i >= 0; i--) {
        const p = s.plants[i];
        p.animPhase += dt * 3.2;
        if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 18);

        if (p.type === 'sunflower') {
          p.sunTimer -= dt;
          if (p.sunTimer <= 0) {
            p.sunTimer = activeGp.sunflowerInterval || PLANT_CONFIG.sunflower.sunInterval || 7.5;
            spawnSun(p.x + p.w * 0.55, p.y + p.h * 0.35, p.y + p.h * 0.65, true);
          }
        } else if (p.type === 'peashooter') {
          p.shootTimer -= dt;
          const hasTargetInRow = s.enemies.some(
            (e) => e.row === p.row && e.x > p.x + p.w * 0.35
          );
          if (hasTargetInRow && p.shootTimer <= 0) {
            p.shootTimer = activeGp.peashooterInterval || PLANT_CONFIG.peashooter.shootInterval || 1.38;
            p.recoil = 5;
            s.projectiles.push({
              row: p.row,
              x: p.x + p.w * 0.72,
              y: p.y + p.h * 0.42,
              colsPerSec: 2.45,
              dmg: activeGp.peashooterDamage || 28,
              radius: 6,
            });
            audioRef.current?.playShoot();
          }
        } else if (p.type === 'bomb') {
          p.fuseTimer -= dt;
          if (p.fuseTimer <= 0) {
            s.plants.splice(i, 1);
            detonateBomb(p);
          }
        }
      }

      const thresholds = getCombatThresholds(s.cellW);

      for (let i = s.projectiles.length - 1; i >= 0; i--) {
        const pr = s.projectiles[i];
        pr.x += getEnemyPixelSpeed(pr.colsPerSec, s.cellW) * dt;

        if (pr.x > s.canvasWidth + 20) {
          s.projectiles.splice(i, 1);
          continue;
        }

        for (let j = s.enemies.length - 1; j >= 0; j--) {
          const e = s.enemies[j];
          if (e.row !== pr.row) continue;
          const hitRadius = e.isBoss ? thresholds.bossHitRadius : thresholds.termulHitRadius;
          if (Math.abs(pr.x - e.x) <= hitRadius) {
            e.hp -= pr.dmg;
            e.hitFlash = 0.14;
            if (e.type === 'armored') {
              audioRef.current?.playArmorHit();
            } else {
              audioRef.current?.playHit();
            }
            createParticles(pr.x, pr.y, '#E86A28', 5);
            s.projectiles.splice(i, 1);

            if (e.hp <= 0) {
              handleEnemyDefeated(e, j);
            } else if (e.isBoss) {
              syncHud();
            }
            break;
          }
        }
      }

        for (let i = s.enemyProjectiles.length - 1; i >= 0; i--) {
          const ep = s.enemyProjectiles[i];
          ep.x -= getEnemyPixelSpeed(ep.colsPerSec, s.cellW) * dt;

          if (ep.x < -20) {
            s.enemyProjectiles.splice(i, 1);
            continue;
          }

          let hitPlant: Plant | null = null;
          for (const p of s.plants) {
            if (p.row === ep.row && p.type !== 'bomb') {
              const plantCenter = p.x + p.w * 0.5;
              if (Math.abs(ep.x - plantCenter) <= thresholds.plantHitRadius) {
                hitPlant = p;
                break;
              }
            }
          }

          if (hitPlant) {
            hitPlant.hp -= ep.dmg;
            audioRef.current?.playFrogBite();
            createParticles(
              hitPlant.x + hitPlant.w * 0.5,
              hitPlant.y + hitPlant.h * 0.5,
              ep.fromBoss ? '#D9433B' : '#7ED957',
              5
            );
            s.enemyProjectiles.splice(i, 1);
            if (hitPlant.hp <= 0) {
              const pIdx = s.plants.indexOf(hitPlant);
              if (pIdx !== -1) s.plants.splice(pIdx, 1);
            }
          }
        }

        for (let i = s.enemies.length - 1; i >= 0; i--) {
        const e = s.enemies[i];
        const skill = getEnemySkillSpec(
          e.type,
          s.wave,
          runtimeConfigRef.current.gameplay.maxWaves || MAX_WAVES
        );
        const hopRate =
          e.isBoss ? 4.4 : e.type === 'fast' ? 8.2 : e.type === 'armored' ? 5.2 : e.type === 'spitter' ? 5.6 : 6.4;
        e.walkPhase += dt * hopRate;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

        let blockingPlant: Plant | null = null;
        for (const p of s.plants) {
          if (p.row === e.row && p.type !== 'bomb') {
            const plantCenter = p.x + p.w * 0.55;
            const reach = e.isBoss ? thresholds.bossHitRadius : thresholds.termulHitRadius;
            if (e.x - reach <= plantCenter && e.x >= p.x + p.w * 0.15) {
              blockingPlant = p;
              break;
            }
          }
        }

        e.isBlocking = Boolean(blockingPlant);

        if (blockingPlant) {
          e.spitWindup = 0;
          e.biteTimer += dt;
          if (e.biteTimer >= skill.biteInterval) {
            e.biteTimer = 0;
            e.biteCount += 1;
            const isHeavyBash =
              skill.bashEveryNBites > 0 && e.biteCount % skill.bashEveryNBites === 0;
            const hitDmg = isHeavyBash ? skill.bashDmg : skill.biteDmg;
            blockingPlant.hp -= hitDmg;
            if (isHeavyBash && (e.type === 'armored' || e.isBoss)) {
              audioRef.current?.playShieldBash();
              addFloatingText(
                blockingPlant.x + blockingPlant.w * 0.5,
                blockingPlant.y + 16,
                `💥 -${hitDmg}`,
                '#B84A42',
                11
              );
            } else {
              audioRef.current?.playFrogBite();
            }
            createParticles(
              blockingPlant.x + blockingPlant.w * 0.5,
              blockingPlant.y + blockingPlant.h * 0.5,
              isHeavyBash ? '#E8B948' : '#78AD6E',
              isHeavyBash ? 6 : 4
            );
            if (blockingPlant.hp <= 0) {
              const idx = s.plants.indexOf(blockingPlant);
              if (idx !== -1) s.plants.splice(idx, 1);
            }
          }
        } else {
          const hasForwardTarget =
            skill.canRangedSkill &&
            s.plants.some(
              (p) =>
                p.type !== 'bomb' &&
                (p.row === e.row || (e.isBoss && skill.rangedLanes > 1 && Math.abs(p.row - e.row) <= 1)) &&
                canEnemySpitAtTarget(
                  e.x,
                  s.canvasWidth,
                  s.cellW,
                  p.x + p.w * 0.5,
                  skill.rangedRangeCols
                )
            );

          if (hasForwardTarget) {
            if (e.spitWindup > 0) {
              e.spitWindup -= dt;
              if (e.spitWindup <= 0) {
                e.spitWindup = 0;
                e.spitTimer = skill.rangedCooldown;

                const targetRows: number[] = [e.row];
                if (e.isBoss && skill.rangedLanes >= 2) {
                  if (e.row > 0) targetRows.push(e.row - 1);
                  else if (e.row + 1 < ROWS) targetRows.push(e.row + 1);
                }
                if (e.isBoss && skill.rangedLanes >= 3) {
                  if (e.row + 1 < ROWS && !targetRows.includes(e.row + 1)) {
                    targetRows.push(e.row + 1);
                  } else if (e.row - 2 >= 0 && !targetRows.includes(e.row - 2)) {
                    targetRows.push(e.row - 2);
                  }
                }

                targetRows.forEach((tr) => {
                  for (let b = 0; b < skill.rangedBurstCount; b++) {
                    s.enemyProjectiles.push({
                      row: tr,
                      x: e.x - s.cellW * (0.24 + b * 0.22),
                      y: tr * s.cellH + s.cellH * 0.48,
                      colsPerSec: skill.rangedSpeedCols,
                      dmg: skill.rangedDmg,
                      radius: e.isBoss ? 8 : e.type === 'spitter' ? 5.8 : 4.6,
                      fromBoss: e.isBoss,
                      sourceKind: e.type,
                    });
                  }
                });

                if (e.type === 'fast') {
                  audioRef.current?.playLightningSpit();
                } else {
                  audioRef.current?.playEnemySpit();
                }
              }
            } else {
              e.spitTimer -= dt;
              if (e.spitTimer <= 0) {
                e.spitWindup = skill.rangedWindup;
              } else {
                const hop = getFrogHopKinematics(e.walkPhase, false, e.isBoss);
                e.x -= getEnemyPixelSpeed(e.colsPerSec, s.cellW) * hop.speedMultiplier * dt;
              }
            }
          } else {
            e.spitWindup = 0;
            const hop = getFrogHopKinematics(e.walkPhase, false, e.isBoss);
            e.x -= getEnemyPixelSpeed(e.colsPerSec, s.cellW) * hop.speedMultiplier * dt;
          }
        }

        const mower = s.mowers.find((m) => m.row === e.row && !m.used && !m.hijacked) || null;
        if (e.isBoss) {
          if (e.x <= thresholds.bossBreachX) {
            triggerGardenBreach(e, mower);
            return;
          }
        } else {
          if (mower && !mower.active && e.x <= thresholds.mowerTriggerX) {
            mower.active = true;
            audioRef.current?.playMower();
          } else if (!mower && e.x <= thresholds.emptyBreachX) {
            triggerGardenBreach(e, null);
            return;
          }
        }
      }

      for (const m of s.mowers) {
        if (!m.active || m.used || m.hijacked) continue;
        m.x += getEnemyPixelSpeed(m.colsPerSec, s.cellW) * dt;

        for (let i = s.enemies.length - 1; i >= 0; i--) {
          const e = s.enemies[i];
          if (e.row === m.row && Math.abs(e.x - m.x) < thresholds.bossHitRadius) {
            if (e.isBoss) {
              triggerGardenBreach(e, m);
              return;
            } else {
              handleEnemyDefeated(e, i);
            }
          }
        }

        if (m.x > s.canvasWidth + 40) {
          m.used = true;
          m.active = false;
        }
      }

      for (let i = s.suns.length - 1; i >= 0; i--) {
        const sunItem = s.suns[i];
        sunItem.pulse += dt * 4.5;
        sunItem.life -= dt;

        if (sunItem.life <= 0) {
          s.suns.splice(i, 1);
          continue;
        }

        if (s.autoSunEnabled) {
          if (sunItem.autoDelay > 0) {
            sunItem.autoDelay -= dt;
          } else {
            sunItem.magnetized = true;
          }
        }

        if (sunItem.magnetized) {
          const targetX = 36;
          const targetY = 14;
          const dx = targetX - sunItem.x;
          const dy = targetY - sunItem.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 22) {
            collectSunItem(sunItem);
            s.suns.splice(i, 1);
            continue;
          } else {
            const flySpeed = 540;
            sunItem.x += (dx / dist) * flySpeed * dt;
            sunItem.y += (dy / dist) * flySpeed * dt;
          }
        } else {
          if (sunItem.fromPlant) {
            if (sunItem.y < sunItem.targetY) {
              sunItem.vy += 170 * dt;
              sunItem.y += sunItem.vy * dt;
            }
          } else if (sunItem.y < sunItem.targetY) {
            sunItem.y += sunItem.vy * dt;
          }
        }
      }

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          s.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 140 * dt;
      }

      for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
        const ft = s.floatingTexts[i];
        ft.life -= dt;
        if (ft.life <= 0) {
          s.floatingTexts.splice(i, 1);
          continue;
        }
        ft.y -= 18 * dt;
      }
    };

    let rafId = 0;
    let lastTime = 0;
    let lastIdleRender = 0;
    let lastIdleSignature = '';

    const tick = (timestamp: number) => {
      if (!lastTime) lastTime = timestamp;
      const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
      lastTime = timestamp;

      const s = simRef.current;
      const isIdle = s.gameState !== 'playing' || s.isPaused;
      const idleSig = `${s.gameState}:${s.isPaused}:${s.canvasWidth}x${s.canvasHeight}`;

      if (!isIdle) {
        updateSim(dt);
        renderGardenFrame({
          ctx,
          canvasWidth: s.canvasWidth,
          canvasHeight: s.canvasHeight,
          cellW: s.cellW,
          cellH: s.cellH,
          screenShake: s.screenShake,
          gameState: s.gameState,
          isPaused: s.isPaused,
          selectedPlant: s.selectedPlant,
          hoverCell: s.hoverCell,
          plants: s.plants,
          enemies: s.enemies,
          projectiles: s.projectiles,
          enemyProjectiles: s.enemyProjectiles,
          suns: s.suns,
          particles: s.particles,
          floatingTexts: s.floatingTexts,
          mowers: s.mowers,
        });
        lastIdleSignature = '';
      } else if (idleSig !== lastIdleSignature || timestamp - lastIdleRender >= 600) {
        lastIdleSignature = idleSig;
        lastIdleRender = timestamp;
        renderGardenFrame({
          ctx,
          canvasWidth: s.canvasWidth,
          canvasHeight: s.canvasHeight,
          cellW: s.cellW,
          cellH: s.cellH,
          screenShake: 0,
          gameState: s.gameState,
          isPaused: s.isPaused,
          selectedPlant: s.selectedPlant,
          hoverCell: s.hoverCell,
          plants: s.plants,
          enemies: s.enemies,
          projectiles: s.projectiles,
          enemyProjectiles: s.enemyProjectiles,
          suns: s.suns,
          particles: s.particles,
          floatingTexts: s.floatingTexts,
          mowers: s.mowers,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [endGame, syncHud]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.gameState !== 'playing' || s.isPaused || !canvasRef.current) return;
    audioRef.current?.unlock();
    audioRef.current?.startBGM(false);

    const rect = canvasRef.current.getBoundingClientRect();
    const pos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const cell = getGridCellFromPoint(pos.x, pos.y, rect.width, rect.height);
    const col = cell ? cell.col : -1;
    const row = cell ? cell.row : -1;

    if (s.selectedPlant !== 'shovel') {
      for (let i = s.suns.length - 1; i >= 0; i--) {
        const sunItem = s.suns[i];
        if (sunItem.collected) continue;
        const dist = Math.hypot(pos.x - sunItem.x, pos.y - sunItem.y);
        if (dist <= sunItem.radius + 18) {
          collectSunItem(sunItem);
          s.suns.splice(i, 1);
          return;
        }
      }
    }

    if (!s.selectedPlant) return;
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;

    const existingIdx = s.plants.findIndex((p) => p.row === row && p.col === col);

    if (s.selectedPlant === 'shovel') {
      const shovelCost = getRuntimeUnitCost('shovel');
      if (s.sun < shovelCost) {
        audioRef.current?.playError();
        addFloatingText(
          col * s.cellW + s.cellW / 2,
          row * s.cellH + 20,
          `Butuh ${shovelCost} 🌾!`,
          '#B84A42',
          11
        );
        s.selectedPlant = null;
        syncHud();
        return;
      }
      if (existingIdx !== -1) {
        const removed = s.plants[existingIdx];
        s.plants.splice(existingIdx, 1);
        s.sun -= shovelCost;
        audioRef.current?.playShovel();
        createParticles(removed.x + removed.w / 2, removed.y + removed.h / 2, '#B89B72', 9);
        addFloatingText(
          removed.x + removed.w / 2,
          removed.y + 18,
          `-${shovelCost} 🌾 Dicabut!`,
          '#7A654E',
          11
        );
        s.selectedPlant = null;
        syncHud();
      } else {
        audioRef.current?.playError();
        addFloatingText(col * s.cellW + s.cellW / 2, row * s.cellH + 20, 'Petak kosong!', '#7A654E', 11);
      }
      return;
    }

    if (existingIdx !== -1) {
      audioRef.current?.playError();
      addFloatingText(col * s.cellW + s.cellW / 2, row * s.cellH + 20, 'Sudah terisi!', '#B84A42', 11);
      return;
    }

    const plantType = s.selectedPlant as PlantType;
    const cfg = PLANT_CONFIG[plantType];
    const unitCost = getRuntimeUnitCost(plantType);
    const unitHp = getRuntimeUnitHp(plantType);
    if (!cfg || s.sun < unitCost) {
      audioRef.current?.playError();
      return;
    }

    const gp = runtimeConfigRef.current.gameplay;
    s.sun -= unitCost;
    s.plantsBuilt += 1;
    const newPlant: Plant = {
      type: plantType,
      row,
      col,
      x: col * s.cellW,
      y: row * s.cellH,
      w: s.cellW,
      h: s.cellH,
      hp: unitHp,
      maxHp: unitHp,
      shootTimer: 0.18,
      sunTimer: gp.sunflowerInterval || cfg.sunInterval || 7.5,
      fuseTimer: gp.bombFuse || cfg.fuse || 0.75,
      recoil: 0,
      animPhase: Math.random() * Math.PI * 2,
    };

    s.plants.push(newPlant);
    audioRef.current?.playPlant();
    createParticles(newPlant.x + newPlant.w / 2, newPlant.y + newPlant.h - 12, '#78AD6E', 7);

    s.selectedPlant = null;
    syncHud();
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.gameState !== 'playing' || s.isPaused || !canvasRef.current) {
      s.hoverCell = null;
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const cell = getGridCellFromPoint(
      e.clientX - rect.left,
      e.clientY - rect.top,
      rect.width,
      rect.height
    );
    s.hoverCell = cell;
  };

  const handleToggleBGM = () => {
    const next = !bgmEnabled;
    setBgmEnabled(next);
    audioRef.current?.unlock();
    audioRef.current?.setBGM(next);
    const nextSettings = { ...settingsRef.current, bgmEnabled: next };
    savePlayerSettings(nextSettings);
  };

  const handleToggleSFX = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    audioRef.current?.unlock();
    audioRef.current?.setSFX(next);
    if (next) {
      audioRef.current?.playPlant();
    }
    const nextSettings = { ...settingsRef.current, sfxEnabled: next };
    savePlayerSettings(nextSettings);
  };

  const handleToggleAutoSun = (checked: boolean) => {
    setAutoSunEnabled(checked);
    simRef.current.autoSunEnabled = checked;
    if (checked) {
      simRef.current.suns.forEach((item) => {
        item.autoDelay = 0;
        item.magnetized = true;
      });
    }
    const nextSettings = { ...settingsRef.current, autoSunEnabled: checked };
    savePlayerSettings(nextSettings);
  };

  const copyShareText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
  };

  const downloadSharePoster = () => {
    if (!posterDataUrl) return false;
    const isWin = lastRun?.won ?? false;
    const link = document.createElement('a');
    link.href = posterDataUrl;
    link.download = `poster-termuwo-${isWin ? 'menang' : 'kalah'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    audioRef.current?.playSun();
    emitTrackingEvent('share_poster', { action: 'download_png', won: isWin });
    setShareNotice('✅ Poster PNG diunduh! Siap diunggah ke sosmed.');
    window.setTimeout(() => setShareNotice(''), 3400);
    return true;
  };

  const handleNativePosterShare = async () => {
    const activeRun: GameRunSummary = lastRun || {
      guardName: simRef.current.guardName || 'Penjaga Kebun',
      score: hud.score,
      breakdown: simRef.current.scoreBreakdown,
      sunRemaining: hud.sun,
      won: gamePhase === 'won',
      lostToBoss: false,
      wave: hud.wave,
      durationSeconds: 1,
      plantsBuilt: simRef.current.plantsBuilt,
      enemiesDefeated: simRef.current.enemiesDefeated,
    };
    const url = buildChallengeUrl(window.location.origin, activeRun, runtimeConfig.gameplay.maxWaves || MAX_WAVES);
    const copy = buildShareCopy(activeRun, url, posterVariant);
    const blob = posterBlobRef.current;

    if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const posterFile = new File(
          [blob],
          `poster-termuwo-${activeRun.won ? 'menang' : 'kalah'}.png`,
          { type: 'image/png' }
        );
        const canShareFile =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [posterFile] });
        if (canShareFile) {
          await navigator.share({
            files: [posterFile],
            title: copy.title,
            text: copy.fullText,
          });
          setShareNotice('✅ Poster & ajakan berhasil dibagikan!');
          window.setTimeout(() => setShareNotice(''), 3200);
          return;
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    downloadSharePoster();
    await copyShareText(copy.fullText);
    setShareCopied(true);
    setShareNotice('✅ Poster PNG diunduh & teks tantangan disalin!');
    window.setTimeout(() => {
      setShareCopied(false);
      setShareNotice('');
    }, 3600);
  };

  const handleCopyChallenge = async () => {
    const activeRun: GameRunSummary = lastRun || {
      guardName: simRef.current.guardName || 'Penjaga Kebun',
      score: hud.score,
      breakdown: simRef.current.scoreBreakdown,
      sunRemaining: hud.sun,
      won: gamePhase === 'won',
      lostToBoss: false,
      wave: hud.wave,
      durationSeconds: 1,
      plantsBuilt: simRef.current.plantsBuilt,
      enemiesDefeated: simRef.current.enemiesDefeated,
    };
    const url = buildChallengeUrl(window.location.origin, activeRun, runtimeConfig.gameplay.maxWaves || MAX_WAVES);
    const copy = buildShareCopy(activeRun, url, posterVariant);
    await copyShareText(copy.fullText);
    setShareCopied(true);
    audioRef.current?.playSun();
    window.setTimeout(() => setShareCopied(false), 2600);
  };

  const guardValidation = validateGuardName(guardInput, runtimeConfig.forbiddenNames);
  const filterEntries = (list: LeaderboardEntry[]) =>
    list.filter((entry) => {
      if (runtimeConfig.hiddenLeaderboardIds.includes(entry.id)) return false;
      if (isForbiddenGuardName(entry.guardName || '', runtimeConfig.forbiddenNames)) return false;
      if (runtimeConfig.leaderboardResetEpoch > 0) {
        const ts = Date.parse(entry.updatedAt || '');
        if (!Number.isNaN(ts) && ts < runtimeConfig.leaderboardResetEpoch) return false;
      }
      return true;
    });

  const visibleGlobalLeaderboard = filterEntries(globalLeaderboard);
  const visibleRecentGlobalLeaderboard = filterEntries(recentGlobalLeaderboard);
  const visibleLocalLeaderboard = filterEntries(localLeaderboard);
  const displayLeaderboard =
    visibleGlobalLeaderboard.length > 0 ? visibleGlobalLeaderboard : visibleLocalLeaderboard;

  const activeMaxWaves = runtimeConfig.gameplay.maxWaves || MAX_WAVES;
  const activeGuardLabel = simRef.current.guardName || guardValidation.name || 'Penjaga';
  const activeGuestId = getGuestCloudDocId(lastRun?.guardName || activeGuardLabel);
  const baseShareOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://termuwo.app';
  const currentShareRun: GameRunSummary = lastRun || {
    guardName: activeGuardLabel,
    score: hud.score,
    breakdown: simRef.current.scoreBreakdown,
    sunRemaining: hud.sun,
    won: gamePhase === 'won',
    lostToBoss: false,
    wave: hud.wave,
    durationSeconds: 1,
    plantsBuilt: simRef.current.plantsBuilt,
    enemiesDefeated: simRef.current.enemiesDefeated,
  };
  const currentHref = buildChallengeUrl(baseShareOrigin, currentShareRun, activeMaxWaves);
  const activeShareCopy = buildShareCopy(currentShareRun, currentHref, posterVariant);

  if (isAdminRoute) {
    return (
      <AdminDashboard
        runtimeConfig={runtimeConfig}
        globalEntries={visibleGlobalLeaderboard}
        allCloudEntries={globalLeaderboard}
        recentCloudEntries={recentGlobalLeaderboard}
        localEntries={visibleLocalLeaderboard}
        onConfigApplied={applyRuntimeConfigUpdate}
        onLocalLeaderboardUpdated={setLocalLeaderboard}
        onBackToGame={navigateToGame}
      />
    );
  }

  if (runtimeConfig.maintenanceMode) {
    return (
      <div
        id="maintenance-screen"
        className="min-h-dvh w-full bg-[#F4EFE6] text-[#4A3F35] flex items-center justify-center p-4"
      >
        <TrackingScripts tracking={runtimeConfig.tracking} disabled={isAdminRoute} />
        <div className="w-full max-w-md bg-[#EAE0D2] border-2 border-[#D4C5B0] rounded-3xl p-6 shadow-xl text-center flex flex-col items-center gap-3">
          <img
            src="/icon.svg"
            alt="Logo TerMuWo: Termul vs. Terwo"
            className="w-14 h-14 rounded-2xl bg-[#1E4126] border border-[#4A3420]/30 shadow-sm"
          />
          <span className="inline-flex items-center gap-1.5 bg-[#FCE8E6] border border-[#E6A29B] text-[#B84A42] px-3 py-1 rounded-full text-xs font-cozy font-bold">
            🚧 Mode Pemeliharaan Aktif
          </span>
          <h1 className="font-cozy font-bold text-2xl text-[#4A3F35]">
            {runtimeConfig.maintenanceTitle || 'Sedang Pemeliharaan Kebun'}
          </h1>
          <p className="text-sm text-[#6E5D4B] leading-relaxed">
            {runtimeConfig.maintenanceMessage}
          </p>
          <div className="text-xs font-cozy font-bold text-[#7D6B58] bg-[#FFFDF8] border border-[#D4C5B0] px-3 py-1.5 rounded-xl">
            📅 {clock.fullLabel}
          </div>
          <button
            type="button"
            onClick={navigateToAdmin}
            className="mt-2 text-[11px] font-cozy font-bold text-[#7D6B58] hover:text-[#4A3F35] underline cursor-pointer"
          >
            Masuk Dashboard Admin (/admin)
          </button>
        </div>
      </div>
    );
  }

  const renderUnitCardsGrid = () => (
    <div className="grid grid-cols-5 gap-1 sm:gap-2 w-full h-full">
      <button
        type="button"
        data-plant="sunflower"
        onClick={() => selectPlant('sunflower')}
        title={`Padi MBG — Menghasilkan Butiran Beras (🌾 ${runtimeConfig.gameplay.sunflowerCost})`}
        className={`plant-card relative bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-xl px-0.5 sm:px-2.5 py-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-w-0 h-full ${
          hud.selectedPlant === 'sunflower' ? 'selected' : ''
        } ${hud.sun < runtimeConfig.gameplay.sunflowerCost ? 'disabled' : ''}`}
      >
        <span className="text-sm sm:text-lg leading-none">🌾</span>
        <div className="text-center sm:text-left leading-tight min-w-0 max-w-full">
          <div className="font-cozy font-bold text-[8.5px] min-[400px]:text-[9.5px] sm:text-[11px] text-[#5C4D3C] truncate">
            MBG
          </div>
          <div className="text-[8.5px] sm:text-[10px] font-extrabold text-[#B88924] tabular-nums whitespace-nowrap">
            🌾 {runtimeConfig.gameplay.sunflowerCost}
          </div>
        </div>
        <span className="hidden lg:inline-block text-[9px] font-bold text-[#999084] ml-0.5">
          [1]
        </span>
      </button>

      <button
        type="button"
        data-plant="peashooter"
        onClick={() => selectPlant('peashooter')}
        title={`Pohon Sawit Kopdes — Penembak Buah Sawit (🌾 ${runtimeConfig.gameplay.peashooterCost})`}
        className={`plant-card relative bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-xl px-0.5 sm:px-2.5 py-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-w-0 h-full ${
          hud.selectedPlant === 'peashooter' ? 'selected' : ''
        } ${hud.sun < runtimeConfig.gameplay.peashooterCost ? 'disabled' : ''}`}
      >
        <span className="text-sm sm:text-lg leading-none">🌴</span>
        <div className="text-center sm:text-left leading-tight min-w-0 max-w-full">
          <div className="font-cozy font-bold text-[8.5px] min-[400px]:text-[9.5px] sm:text-[11px] text-[#5C4D3C] truncate">
            Kopdes
          </div>
          <div className="text-[8.5px] sm:text-[10px] font-extrabold text-[#B88924] tabular-nums whitespace-nowrap">
            🌾 {runtimeConfig.gameplay.peashooterCost}
          </div>
        </div>
        <span className="hidden lg:inline-block text-[9px] font-bold text-[#999084] ml-0.5">
          [2]
        </span>
      </button>

      <button
        type="button"
        data-plant="wallnut"
        onClick={() => selectPlant('wallnut')}
        title={`Garuda Danantara — Perisai Kebun Penahan Lompatan & Skill Kodok (🌾 ${runtimeConfig.gameplay.wallnutCost})`}
        className={`plant-card relative bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-xl px-0.5 sm:px-2.5 py-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-w-0 h-full ${
          hud.selectedPlant === 'wallnut' ? 'selected' : ''
        } ${hud.sun < runtimeConfig.gameplay.wallnutCost ? 'disabled' : ''}`}
      >
        <span className="text-sm sm:text-lg leading-none">🦅</span>
        <div className="text-center sm:text-left leading-tight min-w-0 max-w-full">
          <div className="font-cozy font-bold text-[8px] min-[400px]:text-[9.5px] sm:text-[11px] text-[#5C4D3C] truncate">
            Danantara
          </div>
          <div className="text-[8.5px] sm:text-[10px] font-extrabold text-[#B88924] tabular-nums whitespace-nowrap">
            🌾 {runtimeConfig.gameplay.wallnutCost}
          </div>
        </div>
        <span className="hidden lg:inline-block text-[9px] font-bold text-[#999084] ml-0.5">
          [3]
        </span>
      </button>

      <button
        type="button"
        data-plant="bomb"
        onClick={() => selectPlant('bomb')}
        title={`Pengebom Area 3x3 Petak (🌾 ${runtimeConfig.gameplay.bombCost})`}
        className={`plant-card relative bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-xl px-0.5 sm:px-2.5 py-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-w-0 h-full ${
          hud.selectedPlant === 'bomb' ? 'selected' : ''
        } ${hud.sun < runtimeConfig.gameplay.bombCost ? 'disabled' : ''}`}
      >
        <span className="text-sm sm:text-lg leading-none">💣</span>
        <div className="text-center sm:text-left leading-tight min-w-0 max-w-full">
          <div className="font-cozy font-bold text-[8px] min-[400px]:text-[9.5px] sm:text-[11px] text-[#B84A42] truncate">
            Pengebom
          </div>
          <div className="text-[8.5px] sm:text-[10px] font-extrabold text-[#B88924] tabular-nums whitespace-nowrap">
            🌾 {runtimeConfig.gameplay.bombCost}
          </div>
        </div>
        <span className="hidden lg:inline-block text-[9px] font-bold text-[#999084] ml-0.5">
          [4]
        </span>
      </button>

      <button
        type="button"
        data-plant="shovel"
        onClick={() => selectPlant('shovel')}
        title={`Sekop — Cabut / Gali & Hapus objek di petak (🌾 ${runtimeConfig.gameplay.shovelCost}, dapat dipakai berkali-kali)`}
        className={`plant-card relative bg-[#F7F1E7] border-2 border-[#C7B59D] rounded-xl px-0.5 sm:px-2.5 py-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-w-0 h-full ${
          hud.selectedPlant === 'shovel' ? 'selected' : ''
        } ${hud.sun < runtimeConfig.gameplay.shovelCost ? 'disabled' : ''}`}
      >
        <ShovelIcon />
        <div className="text-center sm:text-left leading-tight min-w-0 max-w-full">
          <div className="font-cozy font-bold text-[8.5px] min-[400px]:text-[9.5px] sm:text-[11px] text-[#5C4D3C] truncate">
            Sekop
          </div>
          <div className="text-[8.5px] sm:text-[10px] font-extrabold text-[#B88924] tabular-nums whitespace-nowrap">
            🌾 {runtimeConfig.gameplay.shovelCost}
          </div>
        </div>
        <span className="hidden lg:inline-block text-[9px] font-bold text-[#999084] ml-0.5">
          [5]
        </span>
      </button>
    </div>
  );

  return (
    <div id="game-shell">
      <TrackingScripts tracking={runtimeConfig.tracking} disabled={isAdminRoute} />
      {/* TOP HEADER 2-TIER: JUDUL + TANGGAL TERPUSAT & 1 BARIS KONTROL LENGKAP */}
      <header className="w-full bg-[#EAE0D2] border-b-2 border-[#D4C5B0] shrink-0 z-20 shadow-xs">
        {/* TIER 1: Nama Game di Halaman Permainan (Termul vs. Terwo) di Tengah + Hari, Tanggal & Jam */}
        <div className="hud-tier-1 w-full bg-[#E3D6C3] border-b border-[#D4C5B0] px-2 sm:px-4 py-1 sm:py-1.5 flex flex-col items-center justify-center text-center">
          <div className="flex items-center justify-center gap-1.5 sm:gap-2">
            <img
              src="/icon.svg"
              alt="Logo Termul vs. Terwo"
              className="w-5 h-5 sm:w-6 sm:h-6 rounded-md border border-[#4A3420]/30 shadow-2xs shrink-0 object-cover bg-[#1E4126]"
            />
            <span
              id="hud-game-title"
              className="font-cozy font-bold text-sm sm:text-base md:text-lg text-[#4A3F35] tracking-tight whitespace-nowrap leading-none"
            >
              {runtimeConfig.branding.hudTitle || 'Termul vs. Terwo'}
            </span>
          </div>
          <div
            id="hud-header-clock"
            className="text-[10px] sm:text-xs font-cozy font-semibold text-[#6E5D4B] tabular-nums whitespace-nowrap leading-tight mt-0.5"
          >
            <span className="sm:hidden">📅 {clock.compactLabel}</span>
            <span className="hidden sm:inline">📅 {clock.fullLabel}</span>
          </div>
        </div>

        {/* TIER 2: Satu Baris Lengkap: Beras, Auto, Poin, BGM, SFX, Peringkat, Cara, Jeda, Akhiri */}
        <div className="hud-tier-2 w-full px-1.5 sm:px-4 py-1 sm:py-1.5">
          <div className="w-full max-w-6xl mx-auto flex items-center justify-between gap-1 sm:gap-2 flex-nowrap">
            {/* Sumber Daya: Beras, Auto, Poin */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <div
                title="Jumlah Butiran Beras tersedia"
                className="bg-[#FFFDF8] border border-[#E5C158] rounded-lg px-1.5 sm:px-2.5 py-1 flex items-center gap-1 shadow-2xs tabular-nums whitespace-nowrap"
              >
                <span className="text-xs sm:text-sm leading-none">🌾</span>
                <span className="hidden md:inline text-[11px] font-bold text-[#8C6D3B]">
                  Beras
                </span>
                <span id="sun-count" className="font-cozy font-bold text-[11px] sm:text-xs text-[#5C4D3C]">
                  {hud.sun}
                </span>
              </div>

              <label
                htmlFor="auto-sun-toggle"
                title="Otomatis mengumpulkan butiran beras yang muncul"
                className="bg-[#FFFDF8] hover:bg-[#FFF9E6] border border-[#D4C5B0] rounded-lg px-1.5 sm:px-2.5 py-1 flex items-center gap-1 cursor-pointer shadow-2xs transition whitespace-nowrap"
              >
                <input
                  type="checkbox"
                  id="auto-sun-toggle"
                  checked={autoSunEnabled}
                  onChange={(e) => handleToggleAutoSun(e.target.checked)}
                  className="w-3 h-3 sm:w-3.5 sm:h-3.5 accent-[#63945B] rounded cursor-pointer"
                />
                <span className="font-cozy font-bold text-[10px] sm:text-xs text-[#5C4D3C]">
                  Auto<span className="hidden min-[430px]:inline"> 🌾</span>
                </span>
              </label>

              <div
                title="Perolehan Poin Skor Penjaga"
                className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-lg px-1.5 sm:px-2.5 py-1 flex items-center gap-1 shadow-2xs tabular-nums whitespace-nowrap"
              >
                <span className="text-xs sm:text-sm leading-none">⭐</span>
                <span className="hidden md:inline text-[11px] font-bold text-[#8C6D3B]">
                  Poin
                </span>
                <span id="score-count" className="font-cozy font-bold text-[11px] sm:text-xs text-[#5C4D3C]">
                  {hud.score.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            {/* Kontrol: BGM, SFX, Peringkat, Cara, Jeda, Akhiri */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                id="bgm-btn"
                onClick={handleToggleBGM}
                title={bgmEnabled ? 'Matikan Musik Latar (BGM)' : 'Nyalakan Musik Latar (BGM)'}
                aria-label={bgmEnabled ? 'BGM Nyala' : 'BGM Mati'}
                className={`border rounded-lg px-1.5 sm:px-2 py-1 font-cozy font-bold text-[10.5px] sm:text-xs transition cursor-pointer flex items-center gap-0.5 whitespace-nowrap ${
                  bgmEnabled
                    ? 'bg-[#FFFDF8] hover:bg-white border-[#84B37B] text-[#4F8546]'
                    : 'bg-[#DFD2C0] border-[#C7B59D] text-[#7D6B58] opacity-80'
                }`}
              >
                <span>{bgmEnabled ? '🎵' : '🎶'}</span>
                <span className="hidden sm:inline">BGM</span>
                <span className="hidden lg:inline">{bgmEnabled ? 'ON' : 'OFF'}</span>
                {!bgmEnabled && <span className="sm:hidden text-[9px] font-extrabold">✕</span>}
              </button>

              <button
                type="button"
                id="sfx-btn"
                onClick={handleToggleSFX}
                title={sfxEnabled ? 'Matikan Efek Suara (SFX)' : 'Nyalakan Efek Suara (SFX)'}
                aria-label={sfxEnabled ? 'SFX Nyala' : 'SFX Mati'}
                className={`border rounded-lg px-1.5 sm:px-2 py-1 font-cozy font-bold text-[10.5px] sm:text-xs transition cursor-pointer flex items-center gap-0.5 whitespace-nowrap ${
                  sfxEnabled
                    ? 'bg-[#FFFDF8] hover:bg-white border-[#84B37B] text-[#4F8546]'
                    : 'bg-[#DFD2C0] border-[#C7B59D] text-[#7D6B58] opacity-80'
                }`}
              >
                <span>{sfxEnabled ? '🔊' : '🔇'}</span>
                <span className="hidden sm:inline">SFX</span>
                <span className="hidden lg:inline">{sfxEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={openLeaderboard}
                title="Buka Papan Peringkat"
                aria-label="Peringkat"
                className="bg-[#FFFDF8] hover:bg-white border border-[#E5C158] rounded-lg px-1.5 sm:px-2 py-1 font-cozy font-bold text-[10.5px] sm:text-xs text-[#8C6D3B] transition cursor-pointer flex items-center gap-0.5 whitespace-nowrap"
              >
                <span>🏆</span>
                <span className="hidden md:inline">Peringkat</span>
              </button>

              <button
                type="button"
                onClick={openHelp}
                title="Cara Bermain & Rincian Poin"
                aria-label="Cara Bermain"
                className="bg-[#FFFDF8] hover:bg-white border border-[#D4C5B0] rounded-lg px-1.5 sm:px-2 py-1 font-cozy font-bold text-[10.5px] sm:text-xs text-[#5C4D3C] transition cursor-pointer flex items-center gap-0.5 whitespace-nowrap"
              >
                <span>📖</span>
                <span className="hidden md:inline">Cara</span>
              </button>

              <button
                type="button"
                id="pause-btn"
                onClick={togglePause}
                title="Jeda / Lanjutkan Permainan (Tombol P)"
                aria-label={hud.isPaused ? 'Lanjutkan Permainan' : 'Jeda Permainan'}
                className={`border rounded-lg px-1.5 sm:px-2 py-1 font-cozy font-bold text-[10.5px] sm:text-xs transition cursor-pointer flex items-center gap-0.5 whitespace-nowrap ${
                  hud.isPaused
                    ? 'bg-[#63945B] border-[#4F7A48] text-white'
                    : 'bg-[#FFFDF8] hover:bg-white border-[#D4C5B0] text-[#5C4D3C]'
                }`}
              >
                <span>{hud.isPaused ? '▶️' : '⏸️'}</span>
                <span className="hidden sm:inline">{hud.isPaused ? 'Lanjut' : 'Jeda'}</span>
              </button>

              {gamePhase === 'playing' && (
                <button
                  type="button"
                  id="endgame-btn"
                  onClick={openEndConfirm}
                  title="Akhiri permainan sekarang dan catat skor"
                  aria-label="Akhiri Game"
                  className="bg-[#FCE8E6] hover:bg-[#B84A42] hover:text-white border border-[#E6A29B] text-[#B84A42] rounded-lg px-1.5 sm:px-2 py-1 font-cozy font-bold text-[10.5px] sm:text-xs transition cursor-pointer flex items-center gap-0.5 whitespace-nowrap"
                >
                  <span>🏁</span>
                  <span className="hidden sm:inline">Akhiri</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* AREA LAPANGAN KEBUN (CANVAS & OVERLAY TERPUSAT ANTI-TERPOTONG)     */}
      {/* =================================================================== */}
      <main id="lawn-wrapper" ref={lawnWrapperRef}>
        <canvas
          id="game-canvas"
          ref={canvasRef}
          onClick={handleCanvasClick}
          onPointerMove={handleCanvasPointerMove}
          onPointerLeave={() => {
            simRef.current.hoverCell = null;
          }}
        />

        {/* Stack Pengumuman Gelombang & Bilah HP Raja Termul (Terpusat Penuh & Anti-Terpotong) */}
        {(hud.waveBannerVisible || hud.bossVisible) && (
          <div className="absolute top-2 inset-x-2 sm:inset-x-4 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
            {hud.waveBannerVisible && (
              <div
                id="wave-banner"
                className="max-w-[96%] sm:max-w-xl bg-[#3A2A22]/95 border-2 border-[#E8B948] text-[#FFF8EB] px-3.5 sm:px-5 py-1.5 rounded-2xl sm:rounded-full shadow-xl font-cozy font-bold text-[11px] sm:text-sm text-center leading-snug banner-pulse"
              >
                {hud.waveAnnouncementText}
              </div>
            )}

            {hud.bossVisible && (
              <div
                id="boss-hud-wrap"
                className="w-full max-w-[340px] sm:max-w-md bg-[#3A2A22]/92 border-2 border-[#E8B948] rounded-2xl px-3 py-1.5 shadow-lg"
              >
                <div className="flex items-center justify-between text-[11px] font-cozy font-bold text-[#FFF8EB] mb-1">
                  <span>{hud.bossLabel || '🐸👑 RAJA TERMUL'}</span>
                  <span id="boss-hp-text">
                    {hud.bossHp} / {hud.bossMaxHp} HP
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#241914] rounded-full overflow-hidden border border-[#6E5649]">
                  <div
                    id="boss-hp-bar"
                    className="h-full bg-gradient-to-r from-[#D95B52] to-[#E8B948] transition-all duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Dialog Overlay Saat Permainan Dijeda + Sisipan Smartlink Ads */}
        {gamePhase === 'playing' && hud.isPaused && !helpOpen && !leaderboardOpen && !endConfirmOpen && (
          <div
            id="paused-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="paused-overlay-title"
            className="fixed inset-0 z-30 bg-[#3A2A22]/55 flex items-center justify-center p-3 sm:p-4"
          >
            <div className="w-full max-w-sm mx-auto bg-[#F4EFE6] border-2 border-[#D4C5B0] rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col gap-3 text-center">
              <div>
                <h3
                  id="paused-overlay-title"
                  className="font-cozy font-bold text-lg text-[#4A3F35]"
                >
                  ⏸️ Permainan Dijeda
                </h3>
                <p className="text-[11px] text-[#6E5D4B] mt-0.5">
                  Gelombang {hud.wave}/{activeMaxWaves} • Skor{' '}
                  <strong>{hud.score.toLocaleString('id-ID')} ⭐</strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={togglePause}
                  className="btn-cozy font-cozy font-bold text-xs sm:text-sm py-2.5 px-3 rounded-2xl shadow-sm cursor-pointer"
                >
                  ▶️ Lanjutkan
                </button>
                <button
                  type="button"
                  onClick={() => startGame(simRef.current.guardName)}
                  className="font-cozy font-bold text-xs sm:text-sm bg-[#FFFDF8] hover:bg-white border-2 border-[#D4C5B0] text-[#5C4D3C] py-2.5 px-3 rounded-2xl shadow-sm cursor-pointer"
                >
                  🔄 Ulangi
                </button>
                <button
                  type="button"
                  onClick={openEndConfirm}
                  className="font-cozy font-bold text-xs sm:text-sm bg-[#FCE8E6] hover:bg-[#B84A42] hover:text-white border-2 border-[#E6A29B] text-[#B84A42] py-2 px-3 rounded-2xl shadow-sm transition cursor-pointer"
                >
                  🏁 Akhiri Game
                </button>
                <button
                  type="button"
                  onClick={returnToTitleScreen}
                  className="font-cozy font-bold text-xs sm:text-sm bg-[#FFFDF8] hover:bg-white border-2 border-[#8C6D3B] text-[#5C4D3C] py-2 px-3 rounded-2xl shadow-sm cursor-pointer"
                >
                  🏠 Menu
                </button>
              </div>

              <SmartLinkSponsorButton
                variant="pause"
                id="pause-smartlink"
                ads={runtimeConfig.ads}
              />
            </div>
          </div>
        )}

        {/* Tips Opsional Putar Lanskap (Tidak Memblokir Permainan Potret) */}
        {gamePhase === 'playing' && orientationHint && (
          <div className="absolute bottom-3 inset-x-4 z-20 flex justify-center">
            <div className="bg-[#3A2A22]/92 border border-[#E5C158] text-[#FFFDF8] text-[11px] font-cozy font-bold px-3.5 py-1.5 rounded-full shadow-lg text-center flex items-center gap-2">
              <span>{orientationHint}</span>
              {isPortraitMobile && (
                <button
                  type="button"
                  id="landscape-opt-btn"
                  onClick={handleRequestLandscape}
                  className="bg-[#E5C158] text-[#3A2A22] px-2 py-0.5 rounded-full text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  🔄 Lanskap
                </button>
              )}
            </div>
          </div>
        )}

        {/* LAYAR AWAL PORTAL (DESAIN BARU PENUH) */}
        {gamePhase === 'menu' && (
          <MenuPortal
            runtimeConfig={runtimeConfig}
            activeMaxWaves={activeMaxWaves}
            clock={clock}
            guardInput={guardInput}
            guardValidation={guardValidation}
            usernameInputRef={usernameInputRef}
            onGuardInputChange={(val) => {
              setGuardInput(val);
              if (
                !enteredNameFlagRef.current &&
                validateGuardName(val, runtimeConfigRef.current.forbiddenNames).valid
              ) {
                enteredNameFlagRef.current = true;
                sendAnalyticsSnapshot(true);
              }
            }}
            onStartGame={() => startGame()}
            onOpenLeaderboard={openLeaderboard}
            onOpenHelp={openHelp}
            incomingChallenge={incomingChallenge}
            onDismissChallenge={() => setIncomingChallenge(null)}
            globalLeaderboard={visibleGlobalLeaderboard}
            recentGlobalLeaderboard={visibleRecentGlobalLeaderboard}
            localLeaderboard={visibleLocalLeaderboard}
            leaderboardCloudError={leaderboardCloudError}
            highlightGuestId={activeGuestId}
            currentGuardName={guardInput || simRef.current.guardName}
          />
        )}

        {/* OVERLAY HASIL AKHIR */}
        {gamePhase !== 'playing' && gamePhase !== 'menu' && (
          <div
            id="overlay-screen"
            className="fixed inset-0 z-30 bg-[#F4EFE6] flex items-start sm:items-center justify-center px-3 py-4 sm:p-5 overflow-y-auto overflow-x-hidden cozy-scroll"
          >
            <div className="w-full max-w-[540px] mx-auto my-auto pb-4 flex flex-col items-center text-center gap-3">
              {(
                /* PANEL HASIL AKHIR (MENANG & KALAH YANG JELAS) */
                <div
                  id="endgame-panel"
                  className={`w-full max-w-[480px] mx-auto bg-[#EAE0D2] border-2 rounded-3xl p-4 sm:p-5 shadow-xl flex flex-col items-center text-center gap-3 ${
                    lastRun?.won ? 'border-[#5E8F55]' : 'border-[#D95B52]'
                  }`}
                >
                  <div className="w-full flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        id="result-brand-badge"
                        className="font-cozy font-bold text-[11px] text-[#5C4D3C] bg-[#FFFDF8] border border-[#D4C5B0] px-2.5 py-0.5 rounded-full"
                      >
                        🎮 {runtimeConfig.branding.shortTitle || 'TerMuWo'}
                      </span>
                      <span
                        id="result-status-badge"
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-cozy font-bold shadow-xs ${
                          lastRun?.won
                            ? 'bg-[#4F8546] text-white'
                            : 'bg-[#B84A42] text-white'
                        }`}
                      >
                        {lastRun?.won ? '🏆 STATUS: MENANG!' : '💀 STATUS: KALAH!'}
                      </span>
                    </div>

                    <span className="text-[10px] font-cozy font-bold text-[#6E5D4B] bg-[#FFFDF8] border border-[#D4C5B0] px-2.5 py-1 rounded-full">
                      📅 {clock.compactLabel}
                    </span>
                  </div>

                  <h2 className="font-cozy font-bold text-xl sm:text-2xl text-[#4A3F35] leading-tight">
                    {lastRun?.won
                      ? 'RAJA TERMUL DITUMBANGKAN!'
                      : lastRun?.lostToBoss
                      ? 'KALAH — KEBUN DIKUASAI RAJA TERMUL!'
                      : 'KALAH — PERTAHANAN PENJAGA RUNTUH!'}
                  </h2>

                  <p className="text-xs text-[#6E5D4B]">
                    {lastRun?.won
                      ? `Luar biasa! Hujan Buah Sawit Kopdes bersama Padi MBG, Garuda Danantara, dan Kuda Prabowo sukses menumpas 3 fase Raja Termul hingga Gelombang ${activeMaxWaves}!`
                      : lastRun?.lostToBoss
                      ? 'Raja Termul berhasil menerobos barisan pertahanan hingga menunggangi Kuda Prabowo! Rapikan kembali strategi MBG, Kopdes, dan Garuda Danantaramu!'
                      : `Pasukan Kodok Termul berhasil menerobos barisan kebun di Gelombang ${
                          lastRun?.wave ?? hud.wave
                        }/${activeMaxWaves}. Perkuat pertahanan Garuda Danantara dan Kopdes-mu lalu coba lagi!`}
                  </p>

                  {/* Perolehan Poin Penjaga */}
                  <div className="w-full bg-[#FFFDF8] border-2 border-[#E5C158] rounded-2xl p-3 text-center shadow-sm">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C6D3B]">
                      Perolehan Poin Penjaga ({lastRun?.guardName || 'Penjaga'})
                    </div>
                    <div
                      className={`font-cozy font-bold text-2xl sm:text-3xl my-1 ${
                        lastRun?.won ? 'text-[#5E8F55]' : 'text-[#B84A42]'
                      }`}
                    >
                      {(lastRun?.score ?? hud.score).toLocaleString('id-ID')} ⭐
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[#6E5D4B] border-t border-[#EAE0D2] pt-2 mt-1 text-left">
                      <div className="flex items-center justify-between gap-2 bg-[#F4EFE6] px-2.5 py-1 rounded-xl">
                        <span>🌾 Butiran Beras</span>
                        <strong className="whitespace-nowrap">
                          {(lastRun?.breakdown.sunPoints ?? 0).toLocaleString('id-ID')} ⭐
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-[#F4EFE6] px-2.5 py-1 rounded-xl">
                        <span>🐸 Kalahkan Termul</span>
                        <strong className="whitespace-nowrap">
                          {(lastRun?.breakdown.enemyPoints ?? 0).toLocaleString('id-ID')} ⭐
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-[#F4EFE6] px-2.5 py-1 rounded-xl">
                        <span>🌊 Gelombang</span>
                        <strong className="whitespace-nowrap">
                          {(lastRun?.breakdown.wavePoints ?? 0).toLocaleString('id-ID')} ⭐
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-[#F4EFE6] px-2.5 py-1 rounded-xl">
                        <span>🎁 Bonus Akhir</span>
                        <strong className="whitespace-nowrap">
                          {(lastRun?.breakdown.bonusPoints ?? 0).toLocaleString('id-ID')} ⭐
                        </strong>
                      </div>
                    </div>

                    {/* Status Sinkronisasi Cloud + Tombol Coba Ulang */}
                    <div className="mt-2 pt-2 border-t border-[#EAE0D2] text-[10px] font-bold flex flex-col items-center gap-1.5">
                      {cloudSaveStatus === 'saving' ? (
                        <span className="text-[#8C6D3B]">
                          ☁️ Menyimpan skor ke Peringkat Global Cloud...
                        </span>
                      ) : cloudSaveStatus === 'saved' ? (
                        <span className="text-[#4F8546]">
                          ✅ Skor &amp; peringkat tersimpan di Peringkat Global Cloud!
                        </span>
                      ) : cloudSaveStatus === 'error' ? (
                        <div className="flex flex-col items-center gap-1">
                          <span className="text-[#B84A42]">
                            ⚠️ Tersimpan lokal ({cloudSaveErrorDetail || 'menunggu koneksi Cloud'})
                          </span>
                          {lastRun && (
                            <button
                              type="button"
                              onClick={() => void syncRunToCloud(lastRun)}
                              className="bg-[#FFFDF8] hover:bg-[#FFF9E6] border border-[#E5C158] text-[#8C6D3B] px-3 py-1 rounded-xl font-cozy cursor-pointer"
                            >
                              🔄 Sinkronkan Ulang ke Cloud
                            </button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Papan Peringkat */}
                  {runtimeConfig.allowLeaderboard && (
                    <div className="w-full bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 text-left">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-cozy font-bold text-xs sm:text-sm text-[#5C4D3C]">
                          🏆{' '}
                          {visibleGlobalLeaderboard.length > 0
                            ? 'Peringkat Global (Cloud)'
                            : 'Peringkat Lokal'}
                        </span>
                        <span className="text-[10px] font-bold text-[#8C6D3B]">Skor Terbaik</span>
                      </div>
                      {leaderboardCloudError && (
                        <div className="mb-2 text-[10px] text-[#B84A42] bg-[#FCE8E6] border border-[#E6A29B] rounded-lg px-2 py-1">
                          ⚠️ Sinkron Cloud sementara terganggu ({leaderboardCloudError}).
                        </div>
                      )}
                      <div className="max-h-36 overflow-y-auto cozy-scroll pr-0.5">
                        <LeaderboardList
                          entries={displayLeaderboard}
                          highlightUid={activeGuestId}
                          highlightName={lastRun?.guardName}
                          emptyText="Peringkat bersih (mulai dari 0). Jadilah Penjaga Kebun pertama!"
                          maxItems={8}
                        />
                      </div>
                    </div>
                  )}

                  {/* Tombol Main Lagi / Ganti Nama */}
                  <div className="w-full grid grid-cols-2 gap-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => startGame(lastRun?.guardName || guardInput)}
                      className="font-cozy font-bold text-xs sm:text-sm btn-cozy py-2.5 rounded-2xl shadow-md cursor-pointer"
                    >
                      🔄 MAIN LAGI
                    </button>
                    <button
                      type="button"
                      onClick={returnToTitleScreen}
                      className="font-cozy font-bold bg-[#F4EFE6] hover:bg-white border-2 border-[#8C6D3B] text-[#5C4D3C] py-2.5 px-3 rounded-2xl text-xs sm:text-sm shadow-sm transition cursor-pointer"
                    >
                      👤 Ganti Penjaga
                    </button>
                  </div>

                  {/* Poster Otomatis Multi-Tema & Bagikan Skor + Link Tantangan */}
                  <div className="w-full bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="font-cozy font-bold text-[11px] sm:text-xs text-[#5C4D3C] text-left">
                        🖼️ Tantang Temanmu Kalahkan Raja Termul:
                      </span>
                      {(shareNotice || shareCopied) && (
                        <span className="text-[10px] font-bold text-[#4F8546] text-right">
                          {shareNotice || '✅ Link & teks tantangan tersalin!'}
                        </span>
                      )}
                    </div>

                    {/* Pemilih 10 Poster Tantangan (10 Angle Unik Masing-Masing 1) */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {POSTER_PRESET_OPTIONS.map((preset) => {
                        const isSelected =
                          resolvePosterVariant(currentShareRun, posterVariant) === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            data-poster-preset={preset.id}
                            onClick={() => setPosterVariant(preset.id)}
                            className={`px-1 py-1.5 rounded-xl text-[9px] sm:text-[9.5px] font-cozy font-bold border transition cursor-pointer flex flex-col items-center justify-center gap-0.5 leading-tight ${
                              isSelected
                                ? 'bg-[#63945B] border-[#4F7A48] text-white shadow-xs'
                                : 'bg-[#FFFDF8] border-[#D4C5B0] text-[#5C4D3C] hover:bg-white'
                            }`}
                          >
                            <span
                              className={`text-[8px] uppercase tracking-wider px-1.5 py-0.2 rounded-full ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : preset.badge === 'Menang'
                                  ? 'bg-[#E5F2DF] text-[#4F8546]'
                                  : preset.badge === 'Kalah'
                                  ? 'bg-[#FCE8E6] text-[#B84A42]'
                                  : preset.badge === 'Ajakan'
                                  ? 'bg-[#FFF4D6] text-[#8C6D3B]'
                                  : preset.badge === 'Tantangan'
                                  ? 'bg-[#FFE7D6] text-[#A84E1B]'
                                  : preset.badge === 'Formasi'
                                  ? 'bg-[#E3EEF5] text-[#2F5D7C]'
                                  : preset.badge === 'Strategi'
                                  ? 'bg-[#FBEAD6] text-[#9A5518]'
                                  : preset.badge === 'Bos'
                                  ? 'bg-[#F6DCE3] text-[#942C3D]'
                                  : preset.badge === 'Rekor'
                                  ? 'bg-[#FEF0C7] text-[#8C6D3B]'
                                  : preset.badge === 'Kenal'
                                  ? 'bg-[#DFF0EA] text-[#2E6B52]'
                                  : 'bg-[#EAE0D2] text-[#6E5D4B]'
                              }`}
                            >
                              {preset.badge}
                            </span>
                            <span className="truncate max-w-full">{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {runtimeConfig.gameplay.enableSharePoster !== false && posterDataUrl && (
                      <div className="w-full flex flex-col items-center gap-2 bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-2.5">
                        <img
                          id="share-poster-preview"
                          src={posterDataUrl}
                          alt={
                            lastRun?.won
                              ? 'Poster TerMuWo Kemenangan Raja Termul Ditembak Sawit Kopdes'
                              : 'Poster TerMuWo Raja Termul Menunggangi Kuda Prabowo'
                          }
                          className="w-full max-w-[240px] sm:max-w-[270px] rounded-xl border border-[#DFD2C0] shadow-sm"
                        />
                        <div className="w-full grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            id="share-poster-btn"
                            onClick={() => void handleNativePosterShare()}
                            className="btn-cozy font-cozy font-bold text-[11px] sm:text-xs py-2 px-2 rounded-xl shadow-xs cursor-pointer"
                          >
                            📤 Bagikan Poster
                          </button>
                          <button
                            type="button"
                            id="download-poster-btn"
                            onClick={downloadSharePoster}
                            className="bg-[#FFFDF8] hover:bg-white border-2 border-[#E5C158] text-[#8C6D3B] font-cozy font-bold text-[11px] sm:text-xs py-2 px-2 rounded-xl shadow-xs cursor-pointer"
                          >
                            ⬇️ Unduh PNG
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="w-full grid grid-cols-5 gap-1.5">
                      <a
                        href={`https://api.whatsapp.com/send?text=${encodeURIComponent(activeShareCopy.fullText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Bagikan ke WhatsApp"
                        className="bg-[#25D366] hover:brightness-105 active:scale-95 text-white font-cozy font-bold py-2 px-1 rounded-xl text-[10px] sm:text-[11px] flex flex-col items-center justify-center gap-0.5 shadow-xs transition cursor-pointer no-underline"
                      >
                        <span>WA</span>
                      </a>
                      <a
                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentHref)}&quote=${encodeURIComponent(activeShareCopy.fullText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Bagikan ke Facebook"
                        className="bg-[#1877F2] hover:brightness-105 active:scale-95 text-white font-cozy font-bold py-2 px-1 rounded-xl text-[10px] sm:text-[11px] flex flex-col items-center justify-center gap-0.5 shadow-xs transition cursor-pointer no-underline"
                      >
                        <span>FB</span>
                      </a>
                      <a
                        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(activeShareCopy.fullText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Bagikan ke X"
                        className="bg-[#2B2623] hover:brightness-110 active:scale-95 text-white font-cozy font-bold py-2 px-1 rounded-xl text-[10px] sm:text-[11px] flex flex-col items-center justify-center gap-0.5 shadow-xs transition cursor-pointer no-underline"
                      >
                        <span>X</span>
                      </a>
                      <a
                        href={`https://t.me/share/url?url=${encodeURIComponent(currentHref)}&text=${encodeURIComponent(activeShareCopy.fullText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Bagikan ke Telegram"
                        className="bg-[#229ED9] hover:brightness-105 active:scale-95 text-white font-cozy font-bold py-2 px-1 rounded-xl text-[10px] sm:text-[11px] flex flex-col items-center justify-center gap-0.5 shadow-xs transition cursor-pointer no-underline"
                      >
                        <span>TG</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyChallenge()}
                        title="Salin Link & Teks Tantangan"
                        className="bg-[#FFFDF8] hover:bg-white active:scale-95 border-2 border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold py-1.5 px-1 rounded-xl text-[10px] sm:text-[11px] flex flex-col items-center justify-center gap-0.5 shadow-xs transition cursor-pointer"
                      >
                        <span>{shareCopied ? '✅ Tersalin' : '🔗 Salin'}</span>
                      </button>
                    </div>
                  </div>

                  <SmartLinkSponsorButton
                    variant="result"
                    id="result-smartlink"
                    ads={runtimeConfig.ads}
                  />
                  {runtimeConfig.ads.enableResultNativeBanner && (
                    <NativeBannerSlot
                      label={runtimeConfig.ads.nativeBannerLabelResult || 'Sorotan Spesial'}
                      ctaText="🚀 Kunjungi Pilihan Spesial"
                      ads={runtimeConfig.ads}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <HelpModal
          open={helpOpen}
          onClose={closeHelp}
          ads={runtimeConfig.ads}
          maxWaves={activeMaxWaves}
        />
        <LeaderboardModal
          open={leaderboardOpen}
          onClose={closeLeaderboard}
          globalEntries={visibleGlobalLeaderboard}
          recentGlobalEntries={visibleRecentGlobalLeaderboard}
          localEntries={visibleLocalLeaderboard}
          currentGuardName={guardInput || simRef.current.guardName}
          highlightGuestId={activeGuestId}
          cloudError={leaderboardCloudError}
          ads={runtimeConfig.ads}
        />
        <EndGameConfirmModal
          open={endConfirmOpen}
          guardName={simRef.current.guardName || guardInput || 'Penjaga'}
          wave={hud.wave}
          maxWaves={activeMaxWaves}
          score={hud.score}
          onCancel={cancelEndConfirm}
          onConfirmEnd={confirmEndGame}
          ads={runtimeConfig.ads}
        />
      </main>

      {/* DOCK KARTU PASUKAN & WAVE/MULAI BAWAH: SEJAJAR DI ATAS FOOTER (HP, TABLET, DESKTOP) */}
      {gamePhase === 'playing' && (
        <section
          id="mobile-unit-dock"
          aria-label="Pilihan Pasukan Kebun & Status Gelombang"
          className="w-full bg-[#EAE0D2] border-t-2 border-[#D4C5B0] px-1.5 sm:px-4 py-1 sm:py-1.5 shrink-0 z-20 shadow-xs"
        >
          <div className="w-full max-w-6xl mx-auto flex items-stretch gap-1 sm:gap-2">
            <div className="flex-1 min-w-0">{renderUnitCardsGrid()}</div>

            <div className="shrink-0 flex items-stretch gap-1 sm:gap-2">
              <div
                id="wave-enemy-status"
                title={`Gelombang ${hud.wave}/${activeMaxWaves} • ${hud.enemiesRemaining} Kodok Termul`}
                className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-xl px-1.5 sm:px-3 py-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 text-[9px] sm:text-xs font-cozy font-bold tabular-nums whitespace-nowrap shadow-2xs leading-tight"
              >
                <span className="text-[#5E8F55]">
                  <span className="sm:hidden">
                    {hud.isPrepPhase
                      ? `W${hud.wave}·${hud.prepTimeRemaining}d`
                      : `W${hud.wave}/${activeMaxWaves}`}
                  </span>
                  <span className="hidden sm:inline">
                    {hud.isPrepPhase
                      ? `🌊 W${hud.wave}/${activeMaxWaves} · ⏳ ${hud.prepTimeRemaining}d`
                      : `🌊 Gel. ${hud.wave}/${activeMaxWaves}`}
                  </span>
                </span>
                <span className="hidden sm:inline text-[#C7B59D]">•</span>
                <span className="text-[#B84A42]">🐸 {hud.enemiesRemaining}</span>
              </div>

              {hud.isPrepPhase && !hud.isPaused && (
                <button
                  type="button"
                  id="skip-prep-btn"
                  onClick={() => {
                    if (simRef.current.gameState !== 'playing' || !simRef.current.isPrepPhase) return;
                    simRef.current.isPrepPhase = false;
                    simRef.current.prepTimeRemaining = 0;
                    startWave(simRef.current.wave);
                  }}
                  title="Langsung mulai gelombang sekarang tanpa menunggu persiapan selesai"
                  className="btn-cozy font-cozy font-bold text-[9.5px] sm:text-xs px-2 sm:px-3.5 py-1 rounded-xl shadow-xs cursor-pointer whitespace-nowrap flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 leading-tight"
                >
                  <span>⚔️</span>
                  <span>Mulai</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* STATUS BAR FOOTER: NAMA PEMAIN POJOK KIRI BAWAH, PASANG APP TENGAH, SMARTLINK KANAN */}
      <footer className="w-full bg-[#EAE0D2] border-t-2 border-[#D4C5B0] px-2 sm:px-4 py-1 sm:py-1.5 shrink-0 z-20">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-[#4A3F35]">
          <div
            id="hud-guard-name"
            title={`Penjaga Kebun: ${activeGuardLabel}`}
            className="justify-self-start flex items-center gap-1 font-cozy font-bold whitespace-nowrap min-w-0 max-w-full truncate"
          >
            <span>👤</span>
            <span className="truncate">{activeGuardLabel}</span>
          </div>

          <div className="justify-self-center flex items-center justify-center shrink-0">
            <PWAInstallButton compact footerCenter showFallbackGuide />
          </div>

          <div className="justify-self-end flex items-center justify-end shrink-0">
            <SmartLinkSponsorButton
              variant="footer"
              id="footer-smartlink"
              ads={runtimeConfig.ads}
            />
          </div>
        </div>
      </footer>

      <SocialBarAdLoader active={gamePhase !== 'playing'} ads={runtimeConfig.ads} />
      <PopUnderAdLoader active={gamePhase !== 'playing' && !isAdminRoute} ads={runtimeConfig.ads} />
      <OfflineIndicator />
    </div>
  );
}
