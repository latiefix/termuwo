export const DEFAULT_FORBIDDEN_NAMES: readonly string[] = [
  'latief',
  'amir',
  'latiefix',
  'amiricanox',
  'amiruddin latief',
  'amiruddin',
  'amirudin',
];

export const DEFAULT_SMART_LINK_URL =
  'https://araplhn.org/4/542d49a49a894c19a1bc3dd9cc270e6c';
export const DEFAULT_SOCIAL_BAR_SRC =
  'https://bauval.org/14/3c5be4d50f34ea58eee089aee7a481ab';
export const DEFAULT_NATIVE_BANNER_SRC =
  'https://bauval.org/21/f806ee4ea0fea62c7a97c49effed285f';
export const DEFAULT_NATIVE_CONTAINER_ID =
  'container-f806ee4ea0fea62c7a97c49effed285f';
export const DEFAULT_POP_UNDER_SRC =
  'https://abscloud.org/1/292a66b0a981ce31ca1706e1d182e3ff';

export interface BrandingConfig {
  gameTitle: string;
  hudTitle: string;
  shortTitle: string;
  heroBadgeText: string;
  heroDescription: string;
  startButtonText: string;
  cloudBannerNote: string;
}

export interface AdSettingsConfig {
  smartLinkUrl: string;
  socialBarSrc: string;
  nativeBannerSrc: string;
  nativeContainerId: string;
  popUnderSrc: string;
  enablePopUnder: boolean;
  enableSocialBar: boolean;
  enableMenuNativeBanner: boolean;
  enableResultNativeBanner: boolean;
  enableMenuSmartLink: boolean;
  enableResultSmartLink: boolean;
  enableFooterSmartLink: boolean;
  enableModalSmartLink: boolean;
  enableHeaderSponsorStrip: boolean;
  enableHomeTopBanner: boolean;
  enableHomeMidBanner: boolean;
  enableHomeSidebarSmartLink: boolean;
  enableHomeSidebarGame: boolean;
  enableArticleSmartLink: boolean;
  enableArticleGamePromo: boolean;
  enableArticleSidebarSmartLink: boolean;
  enableArticleSidebarGame: boolean;
  enableArticleBottomNative: boolean;
  enableLegalSidebarSmartLink: boolean;
  enableLegalSidebarGame: boolean;
  enableLegalBottomNative: boolean;
  smartLinkCopyMenu: string;
  smartLinkCopyResult: string;
  smartLinkCopyFooter: string;
  smartLinkCopyHelp: string;
  smartLinkCopyLeaderboard: string;
  smartLinkCopyPause: string;
  smartLinkCopyConfirm: string;
  nativeBannerLabelMenu: string;
  nativeBannerLabelResult: string;
  smartLinkBannerHeadline: string;
  smartLinkBannerSubcopy: string;
  smartLinkBannerCta: string;
  smartLinkBannerTheme: 'emerald_editorial' | 'gold_highlight' | 'clean_minimal';
}

export interface GameplayTuningConfig {
  initialSun: number;
  maxWaves: number;
  prepDuration: number;
  interWavePrep: number;
  enemyHpScale: number;
  enemySpeedScale: number;
  sunflowerCost: number;
  sunflowerHp: number;
  sunflowerInterval: number;
  peashooterCost: number;
  peashooterHp: number;
  peashooterInterval: number;
  peashooterDamage: number;
  wallnutCost: number;
  wallnutHp: number;
  bombCost: number;
  bombDamage: number;
  bombFuse: number;
  shovelCost: number;
  sunEnergyValue: number;
  sunScoreValue: number;
  maxSunPointsPerWave: number;
  mowerColsPerSec: number;
  defaultAutoSun: boolean;
  defaultBgmEnabled: boolean;
  defaultSfxEnabled: boolean;
  enableSharePoster: boolean;
}

export interface TrackingConfig {
  enableMetaPixel: boolean;
  metaPixelId: string;
  enableGtm: boolean;
  gtmId: string;
  enableGa4: boolean;
  ga4Id: string;
  googleSiteVerification: string;
  enableBingVerification: boolean;
  bingSiteVerification: string;
  enableClarity: boolean;
  clarityProjectId: string;
  enableCloudflareAnalytics: boolean;
  cloudflareBeaconToken: string;
  trackGameplayEvents: boolean;
}

export interface AppRuntimeConfig {
  configVersion: number;
  updatedAt: string;
  leaderboardResetEpoch: number;
  hiddenLeaderboardIds: string[];
  forbiddenNames: string[];
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  allowLeaderboard: boolean;
  branding: BrandingConfig;
  ads: AdSettingsConfig;
  gameplay: GameplayTuningConfig;
  tracking: TrackingConfig;
}

export const DEFAULT_RUNTIME_CONFIG: AppRuntimeConfig = {
  configVersion: 1,
  updatedAt: '2026-12-09T00:00:00.000Z',
  leaderboardResetEpoch: 0,
  hiddenLeaderboardIds: [],
  forbiddenNames: [...DEFAULT_FORBIDDEN_NAMES],
  maintenanceMode: false,
  maintenanceTitle: 'Sedang Pemeliharaan Kebun',
  maintenanceMessage:
    'TerMuWo: Termul vs. Terwo sedang dirawat dan diperbarui agar permainan makin seru. Silakan kembali beberapa saat lagi!',
  allowLeaderboard: true,
  branding: {
    gameTitle: 'TerMuWo: Termul vs. Terwo',
    hudTitle: 'Termul vs. Terwo',
    shortTitle: 'TerMuWo',
    heroBadgeText: 'Siasat Hebat Sang Presiden Mengalahkan Raja Termul',
    heroDescription:
      'Lindungi kebun Nusantara dari gelombang Kodok Lincah, Zirah, Kilat, hingga Kodok Sembur bersenjata aktif! Atur strategi Padi MBG, Sawit Kopdes, dan perisai Garuda Danantara karena Kuda nya Presiden Prabowo di garis akhir menanti jika barisanmu bobol!',
    startButtonText: 'MAINKAN STRATEGIMU 🌱',
    cloudBannerNote:
      'Skor otomatis tersimpan ke Peringkat Global Cloud • Main lancar offline',
  },
  ads: {
    smartLinkUrl: DEFAULT_SMART_LINK_URL,
    socialBarSrc: DEFAULT_SOCIAL_BAR_SRC,
    nativeBannerSrc: DEFAULT_NATIVE_BANNER_SRC,
    nativeContainerId: DEFAULT_NATIVE_CONTAINER_ID,
    popUnderSrc: DEFAULT_POP_UNDER_SRC,
    enablePopUnder: false,
    enableSocialBar: true,
    enableMenuNativeBanner: true,
    enableResultNativeBanner: true,
    enableMenuSmartLink: true,
    enableResultSmartLink: true,
    enableFooterSmartLink: true,
    enableModalSmartLink: true,
    enableHeaderSponsorStrip: true,
    enableHomeTopBanner: true,
    enableHomeMidBanner: true,
    enableHomeSidebarSmartLink: true,
    enableHomeSidebarGame: true,
    enableArticleSmartLink: true,
    enableArticleGamePromo: true,
    enableArticleSidebarSmartLink: true,
    enableArticleSidebarGame: true,
    enableArticleBottomNative: true,
    enableLegalSidebarSmartLink: true,
    enableLegalSidebarGame: true,
    enableLegalBottomNative: true,
    smartLinkCopyMenu: 'Klaim Penawaran & Info Spesial Hari Ini',
    smartLinkCopyResult: 'Intip Kejutan Kemenangan & Tautan Seru',
    smartLinkCopyFooter: 'Kejutan Spesial',
    smartLinkCopyHelp: 'Eksplorasi Topik & Panduan Seru Lainnya',
    smartLinkCopyLeaderboard: 'Cek Kabar Trending & Kejutan Hari Ini',
    smartLinkCopyPause: 'Intip Kejutan Spesial Selagi Jeda',
    smartLinkCopyConfirm: 'Cek Info Menarik Sebelum Mengakhiri',
    nativeBannerLabelMenu: 'Sorotan Pilihan',
    nativeBannerLabelResult: 'Sorotan Spesial',
    smartLinkBannerHeadline: 'Rekomendasi Viral & Penawaran Spesial Hari Ini',
    smartLinkBannerSubcopy:
      'Info pilihan untuk pembaca berita politik & pemain TerMuWo — dibuka di tab baru.',
    smartLinkBannerCta: 'Buka Info Spesial',
    smartLinkBannerTheme: 'emerald_editorial',
  },
  gameplay: {
    initialSun: 150,
    maxWaves: 15,
    prepDuration: 28,
    interWavePrep: 10,
    enemyHpScale: 1,
    enemySpeedScale: 1,
    sunflowerCost: 50,
    sunflowerHp: 110,
    sunflowerInterval: 7.5,
    peashooterCost: 100,
    peashooterHp: 130,
    peashooterInterval: 1.38,
    peashooterDamage: 28,
    wallnutCost: 50,
    wallnutHp: 520,
    bombCost: 125,
    bombDamage: 350,
    bombFuse: 0.75,
    shovelCost: 15,
    sunEnergyValue: 25,
    sunScoreValue: 15,
    maxSunPointsPerWave: 180,
    mowerColsPerSec: 2.7,
    defaultAutoSun: true,
    defaultBgmEnabled: true,
    defaultSfxEnabled: true,
    enableSharePoster: true,
  },
  tracking: {
    enableMetaPixel: false,
    metaPixelId: '',
    enableGtm: false,
    gtmId: '',
    enableGa4: false,
    ga4Id: '',
    googleSiteVerification: '',
    enableBingVerification: false,
    bingSiteVerification: '',
    enableClarity: false,
    clarityProjectId: '',
    enableCloudflareAnalytics: false,
    cloudflareBeaconToken: '',
    trackGameplayEvents: true,
  },
};

export function sanitizeSafeHttpsUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return fallback;
    return parsed.toString();
  } catch {
    return fallback;
  }
}

export function sanitizeMetaPixelId(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^\d{10,20}$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeGtmId(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const upper = raw.trim().toUpperCase();
  if (!upper) return '';
  return /^GTM-[A-Z0-9]{4,14}$/.test(upper) ? upper : fallback;
}

export function sanitizeGa4Id(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const upper = raw.trim().toUpperCase();
  if (!upper) return '';
  return /^G-[A-Z0-9]{6,16}$/.test(upper) ? upper : fallback;
}

export function sanitizeVerificationToken(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^[a-zA-Z0-9_-]{8,128}$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeClarityId(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  return /^[a-z0-9]{6,20}$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeCloudflareToken(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  return /^[a-f0-9]{16,64}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function clampNum(raw: unknown, fallback: number, min: number, max: number, allowFloat = false): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(min, Math.min(max, num));
  return allowFloat ? Math.round(clamped * 100) / 100 : Math.round(clamped);
}

export function normalizeForbiddenNamesList(input: unknown): string[] {
  if (!Array.isArray(input)) return [...DEFAULT_FORBIDDEN_NAMES];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const norm = item
      .replace(/[\u0000-\u001F\u007F<>]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 32);
    if (norm.length >= 2 && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
    if (out.length >= 120) break;
  }
  return out;
}

function normalizeHiddenIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (/^[a-zA-Z0-9_-]{2,128}$/.test(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
    if (out.length >= 500) break;
  }
  return out;
}

export function sanitizeRuntimeConfig(
  input: unknown,
  base: AppRuntimeConfig = DEFAULT_RUNTIME_CONFIG
): AppRuntimeConfig {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const rawBranding = (raw.branding && typeof raw.branding === 'object'
    ? raw.branding
    : {}) as Record<string, unknown>;
  const rawAds = (raw.ads && typeof raw.ads === 'object'
    ? raw.ads
    : {}) as Record<string, unknown>;
  const rawGameplay = (raw.gameplay && typeof raw.gameplay === 'object'
    ? raw.gameplay
    : {}) as Record<string, unknown>;
  const rawTracking = (raw.tracking && typeof raw.tracking === 'object'
    ? raw.tracking
    : {}) as Record<string, unknown>;

  const rawContainerId =
    typeof rawAds.nativeContainerId === 'string' &&
    /^[a-zA-Z0-9_-]{3,80}$/.test(rawAds.nativeContainerId.trim())
      ? rawAds.nativeContainerId.trim()
      : base.ads.nativeContainerId;

  return {
    configVersion: clampNum(raw.configVersion, base.configVersion, 1, 1000000),
    updatedAt:
      typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
        ? raw.updatedAt
        : new Date().toISOString(),
    leaderboardResetEpoch: clampNum(
      raw.leaderboardResetEpoch,
      base.leaderboardResetEpoch,
      0,
      9999999999999
    ),
    hiddenLeaderboardIds:
      raw.hiddenLeaderboardIds !== undefined
        ? normalizeHiddenIds(raw.hiddenLeaderboardIds)
        : [...base.hiddenLeaderboardIds],
    forbiddenNames:
      raw.forbiddenNames !== undefined
        ? normalizeForbiddenNamesList(raw.forbiddenNames)
        : [...base.forbiddenNames],
    maintenanceMode:
      typeof raw.maintenanceMode === 'boolean' ? raw.maintenanceMode : base.maintenanceMode,
    maintenanceTitle: sanitizeText(raw.maintenanceTitle, base.maintenanceTitle, 80),
    maintenanceMessage: (() => {
      const msg = sanitizeText(raw.maintenanceMessage, base.maintenanceMessage, 320);
      return /^(Termul Lincah|Sawit Kopdes) sedang dirawat/i.test(msg) ? base.maintenanceMessage : msg;
    })(),
    allowLeaderboard:
      typeof raw.allowLeaderboard === 'boolean' ? raw.allowLeaderboard : base.allowLeaderboard,
    branding: {
      gameTitle: (() => {
        const sanitizedTitle = sanitizeText(rawBranding.gameTitle, base.branding.gameTitle, 48);
        const upper = sanitizedTitle.toUpperCase();
        if (
          upper === 'TERMUL LINCAH' ||
          upper === 'SERANGAN TERMUL LINCAH' ||
          upper === 'SAWIT KOPDES'
        ) {
          return base.branding.gameTitle;
        }
        return sanitizedTitle;
      })(),
      hudTitle: (() => {
        const sanitizedHud = sanitizeText(rawBranding.hudTitle, base.branding.hudTitle, 40);
        const upper = sanitizedHud.toUpperCase();
        if (
          upper === 'TERMUL LINCAH' ||
          upper === 'SERANGAN TERMUL LINCAH' ||
          upper === 'SAWIT KOPDES'
        ) {
          return base.branding.hudTitle;
        }
        return sanitizedHud;
      })(),
      shortTitle: (() => {
        const sanitizedShort = sanitizeText(rawBranding.shortTitle, base.branding.shortTitle, 32);
        const upper = sanitizedShort.toUpperCase();
        if (
          upper === 'TERMUL LINCAH' ||
          upper === 'SERANGAN TERMUL LINCAH' ||
          upper === 'SAWIT KOPDES'
        ) {
          return base.branding.shortTitle;
        }
        return sanitizedShort;
      })(),
      heroBadgeText: (() => {
        const sanitizedBadge = sanitizeText(
          rawBranding.heroBadgeText,
          base.branding.heroBadgeText,
          64
        );
        if (
          sanitizedBadge === 'Pertarungan 15 Gelombang — Kalahkan 3 Raja Termul' ||
          sanitizedBadge === 'Pertarungan 15 Gelombang - Kalahkan 3 Raja Termul' ||
          sanitizedBadge === 'Pertarungan 15 Gelombang Untuk Mengalahkan Raja Termul'
        ) {
          return base.branding.heroBadgeText;
        }
        return sanitizedBadge;
      })(),
      heroDescription: (() => {
        const sanitizedDesc = sanitizeText(
          rawBranding.heroDescription,
          base.branding.heroDescription,
          320
        );
        const legacyDefault =
          'Lindungi kebun Nusantara dari gelombang Kodok Lincah, Zirah, Kilat, hingga Kodok Sembur bersenjata aktif! Atur strategi Padi MBG, Sawit Kopdes, dan perisai Garuda Danantara—karena Kuda Prabowo di garis akhir menanti jika barisanmu bobol!';
        return sanitizedDesc === legacyDefault ? base.branding.heroDescription : sanitizedDesc;
      })(),
      startButtonText: sanitizeText(
        rawBranding.startButtonText,
        base.branding.startButtonText,
        48
      ),
      cloudBannerNote: sanitizeText(
        rawBranding.cloudBannerNote,
        base.branding.cloudBannerNote,
        140
      ),
    },
    ads: {
      smartLinkUrl: sanitizeSafeHttpsUrl(rawAds.smartLinkUrl, base.ads.smartLinkUrl),
      socialBarSrc: sanitizeSafeHttpsUrl(rawAds.socialBarSrc, base.ads.socialBarSrc),
      nativeBannerSrc: sanitizeSafeHttpsUrl(rawAds.nativeBannerSrc, base.ads.nativeBannerSrc),
      nativeContainerId: rawContainerId,
      popUnderSrc: sanitizeSafeHttpsUrl(rawAds.popUnderSrc, base.ads.popUnderSrc),
      enablePopUnder:
        typeof rawAds.enablePopUnder === 'boolean'
          ? rawAds.enablePopUnder
          : base.ads.enablePopUnder,
      enableSocialBar:
        typeof rawAds.enableSocialBar === 'boolean'
          ? rawAds.enableSocialBar
          : base.ads.enableSocialBar,
      enableMenuNativeBanner:
        typeof rawAds.enableMenuNativeBanner === 'boolean'
          ? rawAds.enableMenuNativeBanner
          : base.ads.enableMenuNativeBanner,
      enableResultNativeBanner:
        typeof rawAds.enableResultNativeBanner === 'boolean'
          ? rawAds.enableResultNativeBanner
          : base.ads.enableResultNativeBanner,
      enableMenuSmartLink:
        typeof rawAds.enableMenuSmartLink === 'boolean'
          ? rawAds.enableMenuSmartLink
          : base.ads.enableMenuSmartLink,
      enableResultSmartLink:
        typeof rawAds.enableResultSmartLink === 'boolean'
          ? rawAds.enableResultSmartLink
          : base.ads.enableResultSmartLink,
      enableFooterSmartLink:
        typeof rawAds.enableFooterSmartLink === 'boolean'
          ? rawAds.enableFooterSmartLink
          : base.ads.enableFooterSmartLink,
      enableModalSmartLink:
        typeof rawAds.enableModalSmartLink === 'boolean'
          ? rawAds.enableModalSmartLink
          : base.ads.enableModalSmartLink,
      enableHeaderSponsorStrip:
        typeof rawAds.enableHeaderSponsorStrip === 'boolean'
          ? rawAds.enableHeaderSponsorStrip
          : base.ads.enableHeaderSponsorStrip,
      enableHomeTopBanner:
        typeof rawAds.enableHomeTopBanner === 'boolean'
          ? rawAds.enableHomeTopBanner
          : base.ads.enableHomeTopBanner,
      enableHomeMidBanner:
        typeof rawAds.enableHomeMidBanner === 'boolean'
          ? rawAds.enableHomeMidBanner
          : base.ads.enableHomeMidBanner,
      enableHomeSidebarSmartLink:
        typeof rawAds.enableHomeSidebarSmartLink === 'boolean'
          ? rawAds.enableHomeSidebarSmartLink
          : base.ads.enableHomeSidebarSmartLink,
      enableHomeSidebarGame:
        typeof rawAds.enableHomeSidebarGame === 'boolean'
          ? rawAds.enableHomeSidebarGame
          : base.ads.enableHomeSidebarGame,
      enableArticleSmartLink:
        typeof rawAds.enableArticleSmartLink === 'boolean'
          ? rawAds.enableArticleSmartLink
          : base.ads.enableArticleSmartLink,
      enableArticleGamePromo:
        typeof rawAds.enableArticleGamePromo === 'boolean'
          ? rawAds.enableArticleGamePromo
          : base.ads.enableArticleGamePromo,
      enableArticleSidebarSmartLink:
        typeof rawAds.enableArticleSidebarSmartLink === 'boolean'
          ? rawAds.enableArticleSidebarSmartLink
          : base.ads.enableArticleSidebarSmartLink,
      enableArticleSidebarGame:
        typeof rawAds.enableArticleSidebarGame === 'boolean'
          ? rawAds.enableArticleSidebarGame
          : base.ads.enableArticleSidebarGame,
      enableArticleBottomNative:
        typeof rawAds.enableArticleBottomNative === 'boolean'
          ? rawAds.enableArticleBottomNative
          : base.ads.enableArticleBottomNative,
      enableLegalSidebarSmartLink:
        typeof rawAds.enableLegalSidebarSmartLink === 'boolean'
          ? rawAds.enableLegalSidebarSmartLink
          : base.ads.enableLegalSidebarSmartLink,
      enableLegalSidebarGame:
        typeof rawAds.enableLegalSidebarGame === 'boolean'
          ? rawAds.enableLegalSidebarGame
          : base.ads.enableLegalSidebarGame,
      enableLegalBottomNative:
        typeof rawAds.enableLegalBottomNative === 'boolean'
          ? rawAds.enableLegalBottomNative
          : base.ads.enableLegalBottomNative,
      smartLinkCopyMenu: sanitizeText(rawAds.smartLinkCopyMenu, base.ads.smartLinkCopyMenu, 72),
      smartLinkCopyResult: sanitizeText(
        rawAds.smartLinkCopyResult,
        base.ads.smartLinkCopyResult,
        72
      ),
      smartLinkCopyFooter: sanitizeText(
        rawAds.smartLinkCopyFooter,
        base.ads.smartLinkCopyFooter,
        36
      ),
      smartLinkCopyHelp: sanitizeText(rawAds.smartLinkCopyHelp, base.ads.smartLinkCopyHelp, 72),
      smartLinkCopyLeaderboard: sanitizeText(
        rawAds.smartLinkCopyLeaderboard,
        base.ads.smartLinkCopyLeaderboard,
        72
      ),
      smartLinkCopyPause: sanitizeText(
        rawAds.smartLinkCopyPause,
        base.ads.smartLinkCopyPause,
        72
      ),
      smartLinkCopyConfirm: sanitizeText(
        rawAds.smartLinkCopyConfirm,
        base.ads.smartLinkCopyConfirm,
        72
      ),
      nativeBannerLabelMenu: sanitizeText(
        rawAds.nativeBannerLabelMenu,
        base.ads.nativeBannerLabelMenu,
        40
      ),
      nativeBannerLabelResult: sanitizeText(
        rawAds.nativeBannerLabelResult,
        base.ads.nativeBannerLabelResult,
        40
      ),
      smartLinkBannerHeadline: sanitizeText(
        rawAds.smartLinkBannerHeadline,
        base.ads.smartLinkBannerHeadline,
        88
      ),
      smartLinkBannerSubcopy: sanitizeText(
        rawAds.smartLinkBannerSubcopy,
        base.ads.smartLinkBannerSubcopy,
        140
      ),
      smartLinkBannerCta: sanitizeText(
        rawAds.smartLinkBannerCta,
        base.ads.smartLinkBannerCta,
        36
      ),
      smartLinkBannerTheme:
        rawAds.smartLinkBannerTheme === 'gold_highlight' ||
        rawAds.smartLinkBannerTheme === 'clean_minimal' ||
        rawAds.smartLinkBannerTheme === 'emerald_editorial'
          ? rawAds.smartLinkBannerTheme
          : base.ads.smartLinkBannerTheme,
    },
    gameplay: {
      initialSun: clampNum(rawGameplay.initialSun, base.gameplay.initialSun, 50, 1000),
      maxWaves: clampNum(rawGameplay.maxWaves, base.gameplay.maxWaves, 5, 25),
      prepDuration: clampNum(rawGameplay.prepDuration, base.gameplay.prepDuration, 5, 90),
      interWavePrep: clampNum(rawGameplay.interWavePrep, base.gameplay.interWavePrep, 3, 60),
      enemyHpScale: clampNum(rawGameplay.enemyHpScale, base.gameplay.enemyHpScale, 0.5, 2.5, true),
      enemySpeedScale: clampNum(
        rawGameplay.enemySpeedScale,
        base.gameplay.enemySpeedScale,
        0.5,
        2.5,
        true
      ),
      sunflowerCost: clampNum(rawGameplay.sunflowerCost, base.gameplay.sunflowerCost, 10, 500),
      sunflowerHp: clampNum(rawGameplay.sunflowerHp, base.gameplay.sunflowerHp, 50, 1000),
      sunflowerInterval: clampNum(
        rawGameplay.sunflowerInterval,
        base.gameplay.sunflowerInterval,
        3,
        20,
        true
      ),
      peashooterCost: clampNum(rawGameplay.peashooterCost, base.gameplay.peashooterCost, 25, 500),
      peashooterHp: clampNum(rawGameplay.peashooterHp, base.gameplay.peashooterHp, 50, 1000),
      peashooterInterval: clampNum(
        rawGameplay.peashooterInterval,
        base.gameplay.peashooterInterval,
        0.5,
        4,
        true
      ),
      peashooterDamage: clampNum(
        rawGameplay.peashooterDamage,
        base.gameplay.peashooterDamage,
        10,
        120
      ),
      wallnutCost: clampNum(rawGameplay.wallnutCost, base.gameplay.wallnutCost, 10, 500),
      wallnutHp: clampNum(rawGameplay.wallnutHp, base.gameplay.wallnutHp, 100, 2500),
      bombCost: clampNum(rawGameplay.bombCost, base.gameplay.bombCost, 25, 500),
      bombDamage: clampNum(rawGameplay.bombDamage, base.gameplay.bombDamage, 150, 1000),
      bombFuse: clampNum(rawGameplay.bombFuse, base.gameplay.bombFuse, 0.3, 3, true),
      shovelCost: clampNum(rawGameplay.shovelCost, base.gameplay.shovelCost, 0, 200),
      sunEnergyValue: clampNum(
        rawGameplay.sunEnergyValue,
        base.gameplay.sunEnergyValue,
        10,
        100
      ),
      sunScoreValue: clampNum(rawGameplay.sunScoreValue, base.gameplay.sunScoreValue, 0, 50),
      maxSunPointsPerWave: clampNum(
        rawGameplay.maxSunPointsPerWave,
        base.gameplay.maxSunPointsPerWave,
        0,
        500
      ),
      mowerColsPerSec: clampNum(
        rawGameplay.mowerColsPerSec,
        base.gameplay.mowerColsPerSec,
        1,
        6,
        true
      ),
      defaultAutoSun:
        typeof rawGameplay.defaultAutoSun === 'boolean'
          ? rawGameplay.defaultAutoSun
          : base.gameplay.defaultAutoSun,
      defaultBgmEnabled:
        typeof rawGameplay.defaultBgmEnabled === 'boolean'
          ? rawGameplay.defaultBgmEnabled
          : base.gameplay.defaultBgmEnabled,
      defaultSfxEnabled:
        typeof rawGameplay.defaultSfxEnabled === 'boolean'
          ? rawGameplay.defaultSfxEnabled
          : base.gameplay.defaultSfxEnabled,
      enableSharePoster:
        typeof rawGameplay.enableSharePoster === 'boolean'
          ? rawGameplay.enableSharePoster
          : base.gameplay.enableSharePoster,
    },
    tracking: {
      enableMetaPixel:
        typeof rawTracking.enableMetaPixel === 'boolean'
          ? rawTracking.enableMetaPixel
          : base.tracking.enableMetaPixel,
      metaPixelId: sanitizeMetaPixelId(rawTracking.metaPixelId, base.tracking.metaPixelId),
      enableGtm:
        typeof rawTracking.enableGtm === 'boolean' ? rawTracking.enableGtm : base.tracking.enableGtm,
      gtmId: sanitizeGtmId(rawTracking.gtmId, base.tracking.gtmId),
      enableGa4:
        typeof rawTracking.enableGa4 === 'boolean' ? rawTracking.enableGa4 : base.tracking.enableGa4,
      ga4Id: sanitizeGa4Id(rawTracking.ga4Id, base.tracking.ga4Id),
      googleSiteVerification: sanitizeVerificationToken(
        rawTracking.googleSiteVerification,
        base.tracking.googleSiteVerification
      ),
      enableBingVerification:
        typeof rawTracking.enableBingVerification === 'boolean'
          ? rawTracking.enableBingVerification
          : base.tracking.enableBingVerification,
      bingSiteVerification: sanitizeVerificationToken(
        rawTracking.bingSiteVerification,
        base.tracking.bingSiteVerification
      ),
      enableClarity:
        typeof rawTracking.enableClarity === 'boolean'
          ? rawTracking.enableClarity
          : base.tracking.enableClarity,
      clarityProjectId: sanitizeClarityId(
        rawTracking.clarityProjectId,
        base.tracking.clarityProjectId
      ),
      enableCloudflareAnalytics:
        typeof rawTracking.enableCloudflareAnalytics === 'boolean'
          ? rawTracking.enableCloudflareAnalytics
          : base.tracking.enableCloudflareAnalytics,
      cloudflareBeaconToken: sanitizeCloudflareToken(
        rawTracking.cloudflareBeaconToken,
        base.tracking.cloudflareBeaconToken
      ),
      trackGameplayEvents:
        typeof rawTracking.trackGameplayEvents === 'boolean'
          ? rawTracking.trackGameplayEvents
          : base.tracking.trackGameplayEvents,
    },
  };
}
