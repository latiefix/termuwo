import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FORBIDDEN_NAMES,
  DEFAULT_RUNTIME_CONFIG,
  sanitizeClarityId,
  sanitizeCloudflareToken,
  sanitizeGa4Id,
  sanitizeGtmId,
  sanitizeMetaPixelId,
  sanitizeRuntimeConfig,
  sanitizeSafeHttpsUrl,
  sanitizeVerificationToken,
} from './config';
import {
  aggregateAnalyticsSessions,
  formatDurationIndo,
  getJakartaDateKey,
  mapIndonesianProvinceCode,
  mapTimezoneToRegionLabel,
  mergeAnalyticsSessionLists,
  type AnalyticsSessionRecord,
} from './analytics';
import {
  MAX_SUN_POINTS_PER_WAVE,
  MAX_WAVES,
  PLANT_CONFIG,
  ROWS,
  SUN_SCORE_VALUE,
  buildWaveQueue,
  calculateSunPointsAward,
  calculateWinBonus,
  canEnemySpitAtTarget,
  detectPlayerDeviceType,
  formatDeviceBadge,
  formatLeaderboardTimeLabel,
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
  mergeLocalLeaderboard,
  sanitizeGuardName,
  validateGuardName,
} from './rules';
import { getGuestCloudDocId } from './storage';
import {
  POSTER_PRESET_OPTIONS,
  buildShareCopy,
  formatPosterDomain,
  resolvePosterVariant,
} from './poster';
import {
  buildChallengeUrl,
  buildDynamicOgMeta,
  escapeHtmlAttr,
  parseChallengeFromSearch,
} from './share';
import type { LeaderboardEntry } from './types';

test('PLANT_CONFIG enforces Garuda Danantara & classic unit labels MBG, Kopdes, Danantara, Pengebom, Sekop', () => {
  assert.equal(PLANT_CONFIG.sunflower.name, 'MBG');
  assert.equal(PLANT_CONFIG.peashooter.name, 'Kopdes');
  assert.equal(PLANT_CONFIG.wallnut.name, 'Danantara');
  assert.equal(PLANT_CONFIG.wallnut.hp, 520);
  assert.equal(PLANT_CONFIG.bomb.name, 'Pengebom');
  assert.equal(PLANT_CONFIG.shovel.name, 'Sekop');
});

test('validateGuardName enforces length 2..16, strips unsafe HTML, and blocks all forbidden owner names', () => {
  assert.equal(validateGuardName('A').valid, false);
  assert.equal(validateGuardName('   ').valid, false);
  assert.equal(validateGuardName('Budi').valid, true);
  assert.equal(validateGuardName('Damir').valid, true);
  assert.equal(sanitizeGuardName('<script>Budi</script>'), 'scriptBudi/scrip');
  assert.equal(validateGuardName('NamaPanjangSekaliLebihDariEnamBelas').name.length, 16);

  const blockedSamples = [
    'Latief',
    'LATIEF',
    'Amir',
    'Amir 99',
    'Latiefix',
    'Amiricanox',
    'Amiruddin Latief',
    'Amiruddin_Latief',
    'Amiruddin',
    'Amirudin',
  ];
  for (const sample of blockedSamples) {
    const check = validateGuardName(sample, DEFAULT_FORBIDDEN_NAMES);
    assert.equal(check.valid, false, `Expected ${sample} to be rejected`);
    assert.equal(check.reason, 'forbidden');
    assert.equal(isForbiddenGuardName(sample), true);
  }

  // Dynamic admin blocklist additions
  assert.equal(validateGuardName('TesterDev', ['testerdev']).reason, 'forbidden');
});

test('sanitizeRuntimeConfig rejects non-HTTPS ad URLs and clamps gameplay bounds safely', () => {
  assert.equal(sanitizeSafeHttpsUrl('javascript:alert(1)', 'https://safe.example'), 'https://safe.example');
  assert.equal(sanitizeSafeHttpsUrl('http://insecure.example/ad', 'https://safe.example'), 'https://safe.example');
  assert.equal(sanitizeSafeHttpsUrl('https://cdn.example/ad.js', 'https://safe.example'), 'https://cdn.example/ad.js');

  const sanitized = sanitizeRuntimeConfig({
    maintenanceMode: true,
    forbiddenNames: ['Latief', 'UserBaru'],
    ads: {
      smartLinkUrl: 'javascript:alert(1)',
      nativeContainerId: 'bad id<script>',
    },
    gameplay: {
      initialSun: 99999,
      maxWaves: 2,
      enemyHpScale: 10,
    },
  });

  assert.equal(sanitized.maintenanceMode, true);
  assert.deepEqual(sanitized.forbiddenNames, ['latief', 'userbaru']);
  assert.equal(sanitized.ads.smartLinkUrl, DEFAULT_RUNTIME_CONFIG.ads.smartLinkUrl);
  assert.equal(sanitized.ads.nativeContainerId, DEFAULT_RUNTIME_CONFIG.ads.nativeContainerId);
  assert.equal(sanitized.gameplay.initialSun, 1000);
  assert.equal(sanitized.gameplay.maxWaves, 5);
  assert.equal(sanitized.gameplay.enemyHpScale, 2.5);
});

test('enemy traversal time stays proportional across mobile (390px) and desktop (1440px)', () => {
  const mobileCellW = 390 / 9;
  const desktopCellW = 1440 / 9;
  const colsPerSec = getEnemyColsPerSec('termul', 1);

  const mobileTime = 390 / getEnemyPixelSpeed(colsPerSec, mobileCellW);
  const desktopTime = 1440 / getEnemyPixelSpeed(colsPerSec, desktopCellW);

  assert.ok(Math.abs(mobileTime - desktopTime) < 0.001);
  assert.equal(getEnemyMaxHp('boss', 5), 1100);
  assert.equal(getEnemyMaxHp('boss', 10), 1850);
  assert.equal(getEnemyMaxHp('boss', 15), 2800);
  assert.equal(getEnemyMaxHp('armored', 6), 240);
  assert.equal(getEnemyMaxHp('spitter', 8), 175);
  assert.equal(getEnemyMaxHp('fast', 7), 139);
  assert.equal(getEnemyMaxHp('termul', 1), 115);
  assert.equal(getEnemyScoreReward('boss', 5), 1100);
  assert.equal(getEnemyScoreReward('boss', 10), 1800);
  assert.equal(getEnemyScoreReward('boss', 15), 3000);
  assert.equal(getEnemyScoreReward('spitter', 8), 220);
});

test('every frog species gains progressive attack skills across waves 1..15', () => {
  const termulW1 = getEnemySkillSpec('termul', 1);
  const termulW4 = getEnemySkillSpec('termul', 4);
  assert.equal(termulW1.canRangedSkill, false);
  assert.equal(termulW4.canRangedSkill, true);
  assert.equal(termulW4.bashEveryNBites, 3);

  const armoredW6 = getEnemySkillSpec('armored', 6);
  assert.equal(armoredW6.canRangedSkill, true);
  assert.equal(armoredW6.bashEveryNBites, 2);

  const fastW7 = getEnemySkillSpec('fast', 7);
  assert.equal(fastW7.canRangedSkill, true);
  assert.ok(fastW7.rangedSpeedCols > armoredW6.rangedSpeedCols);

  const spitterW8 = getEnemySkillSpec('spitter', 8);
  const spitterW11 = getEnemySkillSpec('spitter', 11);
  assert.equal(spitterW8.rangedBurstCount, 1);
  assert.equal(spitterW11.rangedBurstCount, 2);

  const boss1 = getEnemySkillSpec('boss', 5);
  const boss2 = getEnemySkillSpec('boss', 10);
  const boss3 = getEnemySkillSpec('boss', 15);
  assert.equal(getBossTierForWave(5), 1);
  assert.equal(getBossTierForWave(10), 2);
  assert.equal(getBossTierForWave(15), 3);
  assert.equal(boss1.rangedLanes, 1);
  assert.equal(boss2.rangedLanes, 2);
  assert.equal(boss3.rangedLanes, 3);
});

test('frog hop kinematics produce genuine parabolic leaps and landing crouches', () => {
  const peakLeap = getFrogHopKinematics(Math.PI / 2, false, false);
  assert.ok(peakLeap.airRatio > 0.99);
  assert.ok(peakLeap.hopLift > 18);
  assert.ok(peakLeap.speedMultiplier > 3.0);
  assert.ok(peakLeap.legStretch > 0.99);

  const crouch = getFrogHopKinematics(Math.PI * 1.5, false, false);
  assert.equal(crouch.airRatio, 0);
  assert.equal(crouch.hopLift, 0);
  assert.equal(crouch.speedMultiplier, 0);
  assert.ok(crouch.squashY < 0.95);

  const blocked = getFrogHopKinematics(Math.PI / 2, true, true);
  assert.equal(blocked.hopLift, 0);
  assert.equal(blocked.speedMultiplier, 0);
});

test('canEnemySpitAtTarget requires enemy inside arena and plant within 0.45..rangeCols ahead', () => {
  const cellW = 100;
  const canvasW = 900;
  assert.equal(canEnemySpitAtTarget(880, canvasW, cellW, 450), false);
  assert.equal(canEnemySpitAtTarget(700, canvasW, cellW, 400), true);
  assert.equal(canEnemySpitAtTarget(440, canvasW, cellW, 400), false);
  assert.equal(canEnemySpitAtTarget(800, canvasW, cellW, 100), false);
});

test('combat thresholds scale cleanly with cell width', () => {
  const mobile = getCombatThresholds(390 / 9);
  const desktop = getCombatThresholds(1440 / 9);
  assert.ok(mobile.termulHitRadius < desktop.termulHitRadius);
  assert.ok(mobile.bossBreachX < mobile.termulHitRadius * 2);
});

test('buildWaveQueue supports 15 waves, 3 Boss phases (5, 10, 15), and randomized Raja Termul lanes', () => {
  assert.equal(MAX_WAVES, 15);
  assert.equal(isBossWave(5), true);
  assert.equal(isBossWave(8), false);
  assert.equal(isBossWave(10), true);
  assert.equal(isBossWave(12), false);
  assert.equal(isBossWave(15), true);

  const w1 = buildWaveQueue(1, () => 0.5);
  assert.equal(w1.length, 5);
  assert.ok(w1.every((item) => item.type === 'termul'));

  // Boss row should follow RNG instead of always spawning at row 2
  const w5Top = buildWaveQueue(5, () => 0.01);
  const w5Bottom = buildWaveQueue(5, () => 0.99);
  assert.equal(w5Top[0].type, 'boss');
  assert.equal(w5Top[0].row, 0);
  assert.equal(w5Bottom[0].type, 'boss');
  assert.equal(w5Bottom[0].row, ROWS - 1);

  const w6 = buildWaveQueue(6, () => 0.4);
  assert.ok(w6.some((item) => item.type === 'armored'));

  const w7 = buildWaveQueue(7, () => 0.4);
  assert.ok(w7.some((item) => item.type === 'fast'));
  assert.ok(w7.some((item) => item.type === 'armored'));

  const w8 = buildWaveQueue(8, () => 0.4);
  assert.ok(w8.some((item) => item.type === 'spitter'));

  const w10 = buildWaveQueue(10, () => 0.25);
  assert.equal(w10[0].type, 'boss');
  assert.equal(w10[0].row, 1);
  assert.ok(w10.some((item) => item.type === 'spitter'));
  assert.ok(w10.some((item) => item.type === 'armored'));

  const w12 = buildWaveQueue(12, () => 0.4);
  assert.ok(w12.every((item) => item.type !== 'boss'));
  assert.ok(w12.some((item) => item.type === 'spitter'));

  const w15 = buildWaveQueue(15, () => 0.65);
  assert.equal(w15[0].type, 'boss');
  assert.equal(w15[0].row, 3);
  assert.ok(w15.some((item) => item.type === 'spitter'));
  assert.ok(w15.some((item) => item.type === 'fast'));
  assert.ok(w15.some((item) => item.type === 'armored'));
});

test('calculateSunPointsAward caps per-wave sun points to prevent infinite farming', () => {
  assert.equal(calculateSunPointsAward(0), SUN_SCORE_VALUE);
  assert.equal(calculateSunPointsAward(MAX_SUN_POINTS_PER_WAVE - 10), 10);
  assert.equal(calculateSunPointsAward(MAX_SUN_POINTS_PER_WAVE), 0);
});

test('calculateWinBonus awards 800 + 2 * remaining sun', () => {
  assert.equal(calculateWinBonus(150), 1100);
  assert.equal(calculateWinBonus(0), 800);
});

test('mergeLocalLeaderboard aggregates best score per player without duplicating entries', () => {
  const initial: LeaderboardEntry[] = [];
  const afterFirst = mergeLocalLeaderboard(
    initial,
    {
      guardName: 'Budi',
      score: 1200,
      breakdown: { sunPoints: 100, enemyPoints: 500, wavePoints: 150, bonusPoints: 450 },
      sunRemaining: 100,
      won: false,
      lostToBoss: false,
      wave: 3,
      durationSeconds: 90,
      plantsBuilt: 8,
      enemiesDefeated: 5,
    },
    '2026-12-02T10:00:00Z'
  );

  assert.equal(afterFirst.length, 1);
  assert.equal(afterFirst[0].bestScore, 1200);
  assert.equal(afterFirst[0].gamesPlayed, 1);
  assert.equal(afterFirst[0].gamesWon, 0);
  assert.equal(afterFirst[0].gamesLost, 1);

  const afterSecond = mergeLocalLeaderboard(
    afterFirst,
    {
      guardName: 'budi',
      score: 2500,
      breakdown: { sunPoints: 180, enemyPoints: 1200, wavePoints: 620, bonusPoints: 500 },
      sunRemaining: 0,
      won: true,
      lostToBoss: false,
      wave: 15,
      durationSeconds: 210,
      plantsBuilt: 18,
      enemiesDefeated: 25,
      deviceType: 'smartphone',
    },
    '2026-12-02T10:05:00Z'
  );

  assert.equal(afterSecond.length, 1);
  assert.equal(afterSecond[0].bestScore, 2500);
  assert.equal(afterSecond[0].totalScore, 3700);
  assert.equal(afterSecond[0].gamesPlayed, 2);
  assert.equal(afterSecond[0].gamesWon, 1);
  assert.equal(afterSecond[0].gamesLost, 1);
  assert.equal(afterSecond[0].deviceType, 'smartphone');
  assert.equal(afterSecond[0].bestWave, 15);
});

test('detectPlayerDeviceType & formatDeviceBadge distinguish desktop, tablet, and smartphone cleanly', () => {
  assert.equal(
    detectPlayerDeviceType('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36', 390, 5),
    'smartphone'
  );
  assert.equal(
    detectPlayerDeviceType('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', 820, 5),
    'tablet'
  );
  assert.equal(
    detectPlayerDeviceType('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36', 1440, 0),
    'desktop'
  );
  assert.equal(formatDeviceBadge('smartphone'), '📱 Smartphone');
  assert.equal(formatDeviceBadge('tablet'), '📲 Tablet');
  assert.equal(formatDeviceBadge('desktop'), '💻 Desktop');
});

test('getGridCellFromPoint resolves col 8 (petak terakhir) cleanly on mobile landscape and portrait', () => {
  // Compact mobile landscape (e.g. 667x375 phone -> 667x185 lawn)
  assert.deepEqual(getGridCellFromPoint(666, 184, 667, 185), { row: 4, col: 8 });
  assert.deepEqual(getGridCellFromPoint(667, 185, 667, 185), { row: 4, col: 8 });
  assert.deepEqual(getGridCellFromPoint(630, 10, 667, 185), { row: 0, col: 8 });

  // Wide mobile landscape (e.g. 844x230 lawn)
  assert.deepEqual(getGridCellFromPoint(843.5, 229.9, 844, 230), { row: 4, col: 8 });
  assert.deepEqual(getGridCellFromPoint(0, 0, 844, 230), { row: 0, col: 0 });

  // Mobile portrait (e.g. 390x500 lawn)
  assert.deepEqual(getGridCellFromPoint(389, 499, 390, 500), { row: 4, col: 8 });
  assert.deepEqual(getGridCellFromPoint(365, 250, 390, 500), { row: 2, col: 8 });

  // Out-of-bounds or invalid rects
  assert.equal(getGridCellFromPoint(-1, 20, 390, 500), null);
  assert.equal(getGridCellFromPoint(391, 20, 390, 500), null);
  assert.equal(getGridCellFromPoint(10, 10, 0, 185), null);
});

test('buildShareCopy & 10 poster variants cover 10 distinct angles (Menang, Kalah, Netral, Ajakan, Tantangan, Formasi, Strategi, Bos, Rekor, Kenal)', () => {
  assert.equal(POSTER_PRESET_OPTIONS.length, 10);
  const categories = new Set(POSTER_PRESET_OPTIONS.map((p) => p.badge));
  assert.equal(categories.size, 10);
  assert.equal(categories.has('Menang'), true);
  assert.equal(categories.has('Kalah'), true);
  assert.equal(categories.has('Netral'), true);
  assert.equal(categories.has('Ajakan'), true);
  assert.equal(categories.has('Tantangan'), true);
  assert.equal(categories.has('Formasi'), true);
  assert.equal(categories.has('Strategi'), true);
  assert.equal(categories.has('Bos'), true);
  assert.equal(categories.has('Rekor'), true);
  assert.equal(categories.has('Kenal'), true);

  assert.equal(resolvePosterVariant({ won: true }, 'auto'), 'victory_sawit');
  assert.equal(resolvePosterVariant({ won: false }, 'auto'), 'defeat_kuda');
  assert.equal(resolvePosterVariant({ won: true }, 'invite_challenge'), 'invite_challenge');
  assert.equal(resolvePosterVariant({ won: false }, 'invite_play'), 'invite_play');
  assert.equal(resolvePosterVariant({ won: false }, 'strategy_bom'), 'strategy_bom');
  assert.equal(resolvePosterVariant({ won: false }, 'spotlight_boss'), 'spotlight_boss');
  assert.equal(resolvePosterVariant({ won: true }, 'record_trophy'), 'record_trophy');
  assert.equal(resolvePosterVariant({ won: false }, 'kenal_termuwo'), 'kenal_termuwo');

  const winCopy = buildShareCopy(
    {
      guardName: 'Siti',
      score: 4850,
      breakdown: { sunPoints: 500, enemyPoints: 2500, wavePoints: 1200, bonusPoints: 650 },
      sunRemaining: 75,
      won: true,
      lostToBoss: false,
      wave: 15,
      durationSeconds: 320,
      plantsBuilt: 24,
      enemiesDefeated: 42,
    },
    'https://termuwo.app'
  );
  assert.match(winCopy.headline, /RAJA TERMUL DITUMBANGKAN/i);
  assert.match(winCopy.teaser, /Tantang Temanmu Kalahkan Raja Termul/i);
  assert.match(winCopy.fullText, /TerMuWo: Termul vs\. Terwo/);
  assert.match(winCopy.fullText, /game strategi kalahkan Raja Termul/i);
  assert.match(winCopy.fullText, /game multi device online dan offline gratis/i);
  assert.match(winCopy.fullText, /15\/15/);
  assert.match(winCopy.fullText, /Garuda Danantara/i);
  assert.match(winCopy.fullText, /https:\/\/termuwo\.app/);
  assert.equal(/Kucing Perisai|Kodok Merah Besar|Serangan Termul|@ngopimologi|Termul Lincah/i.test(winCopy.fullText), false);

  const loseCopy = buildShareCopy(
    {
      guardName: 'Budi',
      score: 1900,
      breakdown: { sunPoints: 240, enemyPoints: 1100, wavePoints: 560, bonusPoints: 0 },
      sunRemaining: 25,
      won: false,
      lostToBoss: true,
      wave: 10,
      durationSeconds: 180,
      plantsBuilt: 14,
      enemiesDefeated: 19,
    },
    'https://termuwo.app'
  );
  assert.match(loseCopy.headline, /RAJA TERMUL MENUNGGANGI KUDA PRABOWO/i);
  assert.match(loseCopy.teaser, /Kuda Prabowo/i);
  assert.match(loseCopy.teaser, /Tantang Temanmu Kalahkan Raja Termul/i);
  assert.match(loseCopy.fullText, /TerMuWo: Termul vs\. Terwo/);
  assert.match(loseCopy.fullText, /game strategi kalahkan Raja Termul/i);
  assert.match(loseCopy.fullText, /game multi device online dan offline gratis/i);
  assert.match(loseCopy.fullText, /10\/15/);
  assert.match(loseCopy.fullText, /Garuda Danantara/i);
  assert.match(loseCopy.fullText, /Kuda Prabowo/i);
  assert.match(loseCopy.fullText, /menaklukkannya/i);
  assert.match(loseCopy.fullText, /https:\/\/termuwo\.app/);
  assert.equal(/Kucing Perisai|Kodok Merah Besar|Serangan Termul|@ngopimologi|Termul Lincah/i.test(loseCopy.fullText), false);

  const inviteCopy = buildShareCopy(
    {
      guardName: 'Andi',
      score: 850,
      breakdown: { sunPoints: 120, enemyPoints: 500, wavePoints: 230, bonusPoints: 0 },
      sunRemaining: 50,
      won: false,
      lostToBoss: false,
      wave: 3,
      durationSeconds: 70,
      plantsBuilt: 6,
      enemiesDefeated: 8,
    },
    'https://termuwo.app',
    'invite_play'
  );
  assert.match(inviteCopy.headline, /AYO MAIN TERMUWO GRATIS/i);
  assert.match(inviteCopy.fullText, /game multi device online dan offline gratis/i);
  assert.match(inviteCopy.fullText, /Tantang Temanmu Kalahkan Raja Termul/i);

  const neutralCopy = buildShareCopy(
    {
      guardName: 'Andi',
      score: 2100,
      breakdown: { sunPoints: 300, enemyPoints: 1300, wavePoints: 500, bonusPoints: 0 },
      sunRemaining: 50,
      won: true,
      lostToBoss: false,
      wave: 15,
      durationSeconds: 200,
      plantsBuilt: 12,
      enemiesDefeated: 25,
    },
    'https://termuwo.app',
    'neutral_squad'
  );
  assert.match(neutralCopy.headline, /FORMASI PENJAGA VS PASUKAN TERMUL/i);
  assert.match(neutralCopy.fullText, /Padi MBG/i);

  const stratCopy = buildShareCopy(
    {
      guardName: 'Andi',
      score: 2100,
      breakdown: { sunPoints: 300, enemyPoints: 1300, wavePoints: 500, bonusPoints: 0 },
      sunRemaining: 50,
      won: true,
      lostToBoss: false,
      wave: 15,
      durationSeconds: 200,
      plantsBuilt: 12,
      enemiesDefeated: 25,
    },
    'https://termuwo.app',
    'strategy_bom'
  );
  assert.match(stratCopy.headline, /LEDAKAN PENGEBOM/i);

  const bossCopy = buildShareCopy(
    {
      guardName: 'Andi',
      score: 2100,
      breakdown: { sunPoints: 300, enemyPoints: 1300, wavePoints: 500, bonusPoints: 0 },
      sunRemaining: 50,
      won: true,
      lostToBoss: false,
      wave: 15,
      durationSeconds: 200,
      plantsBuilt: 12,
      enemiesDefeated: 25,
    },
    'https://termuwo.app',
    'spotlight_boss'
  );
  assert.match(bossCopy.headline, /3 FASE RAJA TERMUL/i);

  const recordCopy = buildShareCopy(
    {
      guardName: 'Andi',
      score: 2100,
      breakdown: { sunPoints: 300, enemyPoints: 1300, wavePoints: 500, bonusPoints: 0 },
      sunRemaining: 50,
      won: true,
      lostToBoss: false,
      wave: 15,
      durationSeconds: 200,
      plantsBuilt: 12,
      enemiesDefeated: 25,
    },
    'https://termuwo.app',
    'record_trophy'
  );
  assert.match(recordCopy.headline, /REKOR PENJAGA ANDI/i);

  const kenalCopy = buildShareCopy(
    {
      guardName: 'Andi',
      score: 2100,
      breakdown: { sunPoints: 300, enemyPoints: 1300, wavePoints: 500, bonusPoints: 0 },
      sunRemaining: 50,
      won: true,
      lostToBoss: false,
      wave: 15,
      durationSeconds: 200,
      plantsBuilt: 12,
      enemiesDefeated: 25,
    },
    'https://termuwo.app',
    'kenal_termuwo'
  );
  assert.match(kenalCopy.headline, /APA ITU TERMUWO/i);
  assert.match(kenalCopy.fullText, /Ternak Mulyono/i);
  assert.match(kenalCopy.fullText, /Ternak Wowo/i);

  assert.equal(formatPosterDomain('https://termuwo.app/?utm=123#top'), 'https://termuwo.app');
  assert.equal(
    formatPosterDomain('https://ais-pre-nu6phuundneumvdtyogqg7-258398014162.asia-southeast1.run.app/'),
    'ais-pre-nu6phuundneumvdtyogqg7-258398014162.asia-southeast1.run.app'
  );
  assert.equal(formatPosterDomain('http://localhost:3000/'), 'http://localhost:3000');
  assert.equal(formatPosterDomain(''), 'https://termuwo.app');
});

test('DEFAULT_RUNTIME_CONFIG branding uses TerMuWo: Termul vs. Terwo, Termul vs. Terwo, TerMuWo and migrates legacy defaults', () => {
  assert.equal(DEFAULT_RUNTIME_CONFIG.branding.gameTitle, 'TerMuWo: Termul vs. Terwo');
  assert.equal(DEFAULT_RUNTIME_CONFIG.branding.hudTitle, 'Termul vs. Terwo');
  assert.equal(DEFAULT_RUNTIME_CONFIG.branding.shortTitle, 'TerMuWo');
  assert.equal(/termul lincah/i.test(DEFAULT_RUNTIME_CONFIG.branding.gameTitle), false);
  assert.equal(/sawit kopdes/i.test(DEFAULT_RUNTIME_CONFIG.branding.gameTitle), false);
  assert.equal(
    DEFAULT_RUNTIME_CONFIG.branding.heroBadgeText,
    'Siasat Hebat Sang Presiden Mengalahkan Raja Termul'
  );
  const migrated = sanitizeRuntimeConfig({
    branding: { gameTitle: 'SAWIT KOPDES' },
    maintenanceMessage: 'Sawit Kopdes sedang dirawat dan diperbarui agar permainan makin seru.',
  });
  assert.equal(migrated.branding.gameTitle, 'TerMuWo: Termul vs. Terwo');
  assert.equal(migrated.branding.hudTitle, 'Termul vs. Terwo');
  assert.equal(migrated.branding.shortTitle, 'TerMuWo');
  assert.match(migrated.maintenanceMessage, /TerMuWo: Termul vs\. Terwo/i);
});

test('analytics aggregation tracks today, 7d, 30d, 90d, custom, all, funnel, playtime, and geo accurately', () => {
  assert.equal(mapIndonesianProvinceCode('ID', 'JK'), 'DKI Jakarta');
  assert.equal(mapIndonesianProvinceCode('ID', 'ID-JB'), 'Jawa Barat');
  assert.equal(mapIndonesianProvinceCode('ID', 'YO'), 'DI Yogyakarta');
  assert.equal(mapTimezoneToRegionLabel('Asia/Jakarta'), 'WIB • Indonesia Barat');
  assert.equal(mapTimezoneToRegionLabel('Asia/Makassar'), 'WITA • Indonesia Tengah');
  assert.equal(mapTimezoneToRegionLabel('Asia/Jayapura'), 'WIT • Indonesia Timur');
  assert.equal(formatDurationIndo(45), '45 detik');
  assert.equal(formatDurationIndo(125), '2m 5d');

  // Anchor "today" at 2026-12-05T12:00:00+07:00
  const nowMs = Date.parse('2026-12-05T12:00:00+07:00');
  assert.equal(getJakartaDateKey(nowMs), '2026-12-05');

  const sample: AnalyticsSessionRecord[] = [
    {
      sessionId: 'sess_today_front_01',
      dateKey: '2026-12-05',
      startedAtMs: nowMs - 60000,
      lastSeenAtMs: nowMs - 50000,
      stage: 'frontpage_only',
      enteredName: false,
      startedGame: false,
      completedGame: false,
      gamesPlayedCount: 0,
      gamesWonCount: 0,
      gamesLostCount: 0,
      playDurationSec: 0,
      siteDurationSec: 10,
      deviceType: 'smartphone',
      timezoneRegion: 'WIB • Indonesia Barat',
      geoSource: 'proxy_header',
      regionCountry: 'ID',
      regionProvince: 'DKI Jakarta',
      regionCity: 'Jakarta Selatan',
    },
    {
      sessionId: 'sess_today_play_02',
      dateKey: '2026-12-05',
      startedAtMs: nowMs - 300000,
      lastSeenAtMs: nowMs - 100000,
      stage: 'completed',
      enteredName: true,
      startedGame: true,
      completedGame: true,
      gamesPlayedCount: 1,
      gamesWonCount: 1,
      gamesLostCount: 0,
      playDurationSec: 180,
      siteDurationSec: 210,
      deviceType: 'desktop',
      timezoneRegion: 'WIB • Indonesia Barat',
      geoSource: 'timezone_only',
    },
    {
      sessionId: 'sess_7d_name_03',
      dateKey: '2026-12-01',
      startedAtMs: nowMs - 4 * 86_400_000,
      lastSeenAtMs: nowMs - 4 * 86_400_000 + 25000,
      stage: 'name_input',
      enteredName: true,
      startedGame: false,
      completedGame: false,
      gamesPlayedCount: 0,
      gamesWonCount: 0,
      gamesLostCount: 0,
      playDurationSec: 0,
      siteDurationSec: 25,
      deviceType: 'tablet',
      timezoneRegion: 'WITA • Indonesia Tengah',
      geoSource: 'timezone_only',
    },
    {
      sessionId: 'sess_30d_play_04',
      dateKey: '2026-11-15',
      startedAtMs: nowMs - 20 * 86_400_000,
      lastSeenAtMs: nowMs - 20 * 86_400_000 + 120000,
      stage: 'playing',
      enteredName: true,
      startedGame: true,
      completedGame: false,
      gamesPlayedCount: 1,
      gamesWonCount: 0,
      gamesLostCount: 0,
      playDurationSec: 120,
      siteDurationSec: 140,
      deviceType: 'smartphone',
      timezoneRegion: 'WIT • Indonesia Timur',
      geoSource: 'timezone_only',
    },
    {
      sessionId: 'sess_90d_old_05',
      dateKey: '2026-10-01',
      startedAtMs: nowMs - 65 * 86_400_000,
      lastSeenAtMs: nowMs - 65 * 86_400_000 + 60000,
      stage: 'completed',
      enteredName: true,
      startedGame: true,
      completedGame: true,
      gamesPlayedCount: 1,
      gamesWonCount: 0,
      gamesLostCount: 1,
      playDurationSec: 60,
      siteDurationSec: 75,
      deviceType: 'desktop',
      timezoneRegion: 'WIB • Indonesia Barat',
      geoSource: 'timezone_only',
    },
    {
      sessionId: 'sess_lifetime_older_06',
      dateKey: '2026-08-01',
      startedAtMs: nowMs - 126 * 86_400_000,
      lastSeenAtMs: nowMs - 126 * 86_400_000 + 90000,
      stage: 'frontpage_only',
      enteredName: false,
      startedGame: false,
      completedGame: false,
      gamesPlayedCount: 0,
      gamesWonCount: 0,
      gamesLostCount: 0,
      playDurationSec: 0,
      siteDurationSec: 15,
      deviceType: 'smartphone',
      timezoneRegion: 'WIB • Indonesia Barat',
      geoSource: 'timezone_only',
    },
  ];

  const todaySummary = aggregateAnalyticsSessions(sample, 'today', undefined, undefined, nowMs);
  assert.equal(todaySummary.totalVisitors, 2);
  assert.equal(todaySummary.frontpageOnlyCount, 1);
  assert.equal(todaySummary.startedGameCount, 1);
  assert.equal(todaySummary.completedGameCount, 1);
  assert.equal(todaySummary.avgPlayDurationSec, 180);
  assert.equal(todaySummary.hasProxyGeoData, true);
  assert.equal(todaySummary.provinces[0].label, 'DKI Jakarta');

  assert.equal(aggregateAnalyticsSessions(sample, '7d', undefined, undefined, nowMs).totalVisitors, 3);
  assert.equal(aggregateAnalyticsSessions(sample, '30d', undefined, undefined, nowMs).totalVisitors, 4);
  assert.equal(aggregateAnalyticsSessions(sample, '90d', undefined, undefined, nowMs).totalVisitors, 5);

  const customSummary = aggregateAnalyticsSessions(sample, 'custom', '2026-11-01', '2026-12-02', nowMs);
  assert.equal(customSummary.totalVisitors, 2);
  assert.equal(customSummary.enteredNameOnlyCount, 1);
  assert.equal(customSummary.startedGameCount, 1);

  const allSummary = aggregateAnalyticsSessions(sample, 'all', undefined, undefined, nowMs);
  assert.equal(allSummary.totalVisitors, 6);
  assert.equal(allSummary.lifetimeVisitors, 6);
  assert.equal(allSummary.totalPlayDurationSec, 360);
  assert.equal(allSummary.avgPlayDurationSec, 120);

  // Merge maintains monotonic stage & duration progress
  const merged = mergeAnalyticsSessionLists(
    [sample[1]],
    [{ ...sample[1], enteredName: false, startedGame: false, playDurationSec: 12, lastSeenAtMs: nowMs }]
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].completedGame, true);
  assert.equal(merged[0].playDurationSec, 180);
});

test('tracking ID sanitizers strictly validate Meta Pixel, GTM, GA4, and Search Console tokens', () => {
  assert.equal(sanitizeMetaPixelId('123456789012345'), '123456789012345');
  assert.equal(sanitizeMetaPixelId('abc123<script>'), '');
  assert.equal(sanitizeMetaPixelId('12345'), '');

  assert.equal(sanitizeGtmId('gtm-abc1234'), 'GTM-ABC1234');
  assert.equal(sanitizeGtmId('GTM-INVALID!<script>'), '');

  assert.equal(sanitizeGa4Id('g-ab12cd34ef'), 'G-AB12CD34EF');
  assert.equal(sanitizeGa4Id('UA-12345-1'), '');

  assert.equal(sanitizeVerificationToken('Abc_12345-XYZ9876'), 'Abc_12345-XYZ9876');
  assert.equal(sanitizeVerificationToken('bad<tag>value'), '');

  assert.equal(sanitizeClarityId('o1a2b3c4d5'), 'o1a2b3c4d5');
  assert.equal(sanitizeClarityId('bad-id<script>'), '');
  assert.equal(sanitizeClarityId('ab'), '');

  assert.equal(sanitizeCloudflareToken('0123456789abcdef0123456789abcdef'), '0123456789abcdef0123456789abcdef');
  assert.equal(sanitizeCloudflareToken('bad token!'), '');

  const cfg = sanitizeRuntimeConfig({
    ads: {
      popUnderSrc: 'javascript:alert(1)',
      enablePopUnder: true,
      smartLinkBannerTheme: 'gold_highlight',
    },
    gameplay: {
      peashooterDamage: 500,
      bombDamage: 50,
      sunflowerInterval: 1,
      mowerColsPerSec: 12,
      defaultAutoSun: false,
      enableSharePoster: false,
    },
    tracking: {
      enableMetaPixel: true,
      metaPixelId: '987654321098765',
      enableGtm: true,
      gtmId: 'GTM-K9X8P2M',
      enableGa4: true,
      ga4Id: 'G-9A8B7C6D5E',
      googleSiteVerification: 'verify_token_12345',
      enableBingVerification: true,
      bingSiteVerification: 'BING_VERIFY_999',
      enableClarity: true,
      clarityProjectId: 'clarity123',
      enableCloudflareAnalytics: true,
      cloudflareBeaconToken: 'abcdef1234567890abcdef1234567890',
      trackGameplayEvents: false,
    },
  });

  assert.equal(cfg.ads.popUnderSrc, DEFAULT_RUNTIME_CONFIG.ads.popUnderSrc);
  assert.equal(cfg.ads.enablePopUnder, true);
  assert.equal(cfg.ads.smartLinkBannerTheme, 'gold_highlight');
  assert.equal(cfg.gameplay.peashooterDamage, 120);
  assert.equal(cfg.gameplay.bombDamage, 150);
  assert.equal(cfg.gameplay.sunflowerInterval, 3);
  assert.equal(cfg.gameplay.mowerColsPerSec, 6);
  assert.equal(cfg.gameplay.defaultAutoSun, false);
  assert.equal(cfg.gameplay.enableSharePoster, false);

  assert.equal(cfg.tracking.enableMetaPixel, true);
  assert.equal(cfg.tracking.metaPixelId, '987654321098765');
  assert.equal(cfg.tracking.gtmId, 'GTM-K9X8P2M');
  assert.equal(cfg.tracking.ga4Id, 'G-9A8B7C6D5E');
  assert.equal(cfg.tracking.googleSiteVerification, 'verify_token_12345');
  assert.equal(cfg.tracking.enableBingVerification, true);
  assert.equal(cfg.tracking.bingSiteVerification, 'BING_VERIFY_999');
  assert.equal(cfg.tracking.enableClarity, true);
  assert.equal(cfg.tracking.clarityProjectId, 'clarity123');
  assert.equal(cfg.tracking.enableCloudflareAnalytics, true);
  assert.equal(cfg.tracking.cloudflareBeaconToken, 'abcdef1234567890abcdef1234567890');
  assert.equal(cfg.tracking.trackGameplayEvents, false);

  const fallbackThemeCfg = sanitizeRuntimeConfig({
    ads: { smartLinkBannerTheme: 'invalid_theme' },
  });
  assert.equal(fallbackThemeCfg.ads.smartLinkBannerTheme, 'emerald_editorial');

  assert.equal(calculateSunPointsAward(170, 180, 15), 10);
  assert.equal(calculateSunPointsAward(50, 200, 25), 25);
});

test('getBgmStageForWave transitions background music stage after each defeated boss', () => {
  assert.equal(getBgmStageForWave(1, 15, false), 1);
  assert.equal(getBgmStageForWave(5, 15, false), 1);
  assert.equal(getBgmStageForWave(5, 15, true), 2);
  assert.equal(getBgmStageForWave(6, 15, false), 2);
  assert.equal(getBgmStageForWave(10, 15, false), 2);
  assert.equal(getBgmStageForWave(10, 15, true), 3);
  assert.equal(getBgmStageForWave(11, 15, false), 3);
  assert.equal(getBgmStageForWave(15, 15, false), 3);
});

test('formatLeaderboardTimeLabel formats Indonesian relative times and dates accurately', () => {
  const nowMs = Date.parse('2026-12-12T10:00:00Z');
  assert.equal(formatLeaderboardTimeLabel('', nowMs), '');
  assert.equal(formatLeaderboardTimeLabel('invalid-date', nowMs), '');
  assert.equal(formatLeaderboardTimeLabel('2026-12-12T09:59:40Z', nowMs), 'Baru saja');
  assert.equal(formatLeaderboardTimeLabel('2026-12-12T09:55:00Z', nowMs), '5 mnt lalu');
  assert.equal(formatLeaderboardTimeLabel('2026-12-12T07:00:00Z', nowMs), '3 jam lalu');
  assert.equal(formatLeaderboardTimeLabel('2026-12-09T10:00:00Z', nowMs), '3 hr lalu');
  assert.match(formatLeaderboardTimeLabel('2026-11-01T10:00:00Z', nowMs), /2026/);
});

test('getGuestCloudDocId always matches Firestore isGuestLeaderboardId regex and length bounds', () => {
  const pattern = /^guest_[a-zA-Z0-9_-]{4,64}$/;
  const cases = [
    'Budi',
    'A',
    'SuperLongGuardNameWithWeirdChars<>!@#$%^&*()_+1234567890',
    '   ',
    'Penjaga Kebun 99',
  ];
  for (const name of cases) {
    const id = getGuestCloudDocId(name);
    assert.match(id, pattern, `Expected valid guest doc ID for "${name}", got "${id}"`);
  }
});

test('share helpers build/parse friend challenge deep links and escape dynamic OG metadata safely', () => {
  const url = buildChallengeUrl(
    'https://termuwo.app',
    { guardName: 'Budi Santoso', score: 4250, wave: 15, won: true },
    15
  );
  assert.match(url, /^https:\/\/termuwo\.app\/\?/);
  assert.equal(formatPosterDomain(url), 'https://termuwo.app');

  const parsed = parseChallengeFromSearch(new URL(url).search, 15);
  assert.deepEqual(parsed, {
    challengerName: 'Budi Santoso',
    score: 4250,
    wave: 15,
    won: true,
  });

  // Invalid or empty challenge queries return null
  assert.equal(parseChallengeFromSearch(''), null);
  assert.equal(parseChallengeFromSearch('?tantang=A&skor=100'), null);
  assert.equal(parseChallengeFromSearch('?tantang=Budi&skor=-5'), null);
  assert.equal(parseChallengeFromSearch({ tantang: 'Budi', skor: 'abc' }), null);

  // Express req.query object parsing & clamping
  const clamped = parseChallengeFromSearch({ tantang: '<script>Rina', skor: '999999999', gel: '99', menang: '0' }, 15);
  assert.equal(clamped?.score, 200_000_000);
  assert.equal(clamped?.wave, 15);
  assert.equal(clamped?.won, false);
  assert.equal(clamped?.challengerName.includes('<'), false);

  // Dynamic OG metadata always emits absolute 1200x630 banner image URL
  const defaultMeta = buildDynamicOgMeta('https://termuwo.app', null);
  assert.equal(defaultMeta.imageUrl, 'https://termuwo.app/og-banner.jpg');
  assert.equal(defaultMeta.imageWidth, 1200);
  assert.equal(defaultMeta.imageHeight, 630);
  assert.equal(defaultMeta.canonicalUrl, 'https://termuwo.app/');

  const challengeMeta = buildDynamicOgMeta('https://termuwo.app', parsed, 'TerMuWo: Termul vs. Terwo', 15);
  assert.match(challengeMeta.title, /Budi Santoso/);
  assert.match(challengeMeta.description, /4\.250/);
  assert.equal(challengeMeta.imageUrl, 'https://termuwo.app/og-banner.jpg');

  // Attribute escaping neutralizes HTML/JS injection
  assert.equal(escapeHtmlAttr('a"b\'c<d>&e'), 'a&quot;b&#39;c&lt;d&gt;&amp;e');
});

test('article and legal helpers validate slugs, /berita/ routes, WebP/OG images, drafts, and pages safely', async () => {
  const {
    DEFAULT_ARTICLE_COVER,
    buildArticlePath,
    buildArticleShareIntentUrl,
    buildArticleShareUrl,
    estimateReadMinutes,
    getOgImageMimeType,
    getPlainSourceTitle,
    isValidArticleSlug,
    parseArticleSlugFromLocation,
    parseArticleSlugFromPath,
    parseArticleSlugFromSearch,
    resolveArticleOgImageUrl,
    sanitizeArticleCoverUrl,
    slugifyArticleTitle,
    splitArticleParagraphs,
    validateArticleDraft,
  } = await import('./articles');

  assert.equal(
    slugifyArticleTitle('Tips Strategi Garuda Danantara vs Raja Termul!'),
    'tips-strategi-garuda-danantara-vs-raja-termul'
  );
  assert.equal(isValidArticleSlug('tips-strategi-2026'), true);
  assert.equal(isValidArticleSlug('a'), false);
  assert.equal(isValidArticleSlug('Invalid_Slug!'), false);
  assert.equal(isValidArticleSlug('-leading-hyphen'), false);

  assert.equal(sanitizeArticleCoverUrl(''), DEFAULT_ARTICLE_COVER);
  assert.equal(DEFAULT_ARTICLE_COVER, '/og-banner.webp');
  assert.equal(sanitizeArticleCoverUrl('javascript:alert(1)'), DEFAULT_ARTICLE_COVER);
  assert.equal(sanitizeArticleCoverUrl('http://insecure.example/img.jpg'), DEFAULT_ARTICLE_COVER);
  assert.equal(
    sanitizeArticleCoverUrl('https://cdn.example.com/banner.webp'),
    'https://cdn.example.com/banner.webp'
  );

  // Local WebP & JPG covers allowed; traversal blocked
  assert.equal(
    sanitizeArticleCoverUrl('/articles/krisis-pandemi.webp'),
    '/articles/krisis-pandemi.webp'
  );
  assert.equal(
    sanitizeArticleCoverUrl('/articles/krisis-pandemi.jpg'),
    '/articles/krisis-pandemi.jpg'
  );
  assert.equal(
    sanitizeArticleCoverUrl('/articles/../secret.webp'),
    DEFAULT_ARTICLE_COVER
  );

  // OG image maps local .webp -> .jpg twin for legacy social crawler compatibility
  assert.equal(
    resolveArticleOgImageUrl('/articles/krisis-pandemi.webp', 'https://termuwo.app'),
    'https://termuwo.app/articles/krisis-pandemi.jpg'
  );
  assert.equal(
    resolveArticleOgImageUrl('/og-banner.webp', 'https://termuwo.app'),
    'https://termuwo.app/og-banner.jpg'
  );
  assert.equal(
    resolveArticleOgImageUrl('https://cdn.example.com/photo.webp', 'https://termuwo.app'),
    'https://cdn.example.com/photo.webp'
  );
  assert.equal(getOgImageMimeType('https://termuwo.app/articles/krisis-pandemi.jpg'), 'image/jpeg');
  assert.equal(getOgImageMimeType('https://cdn.example.com/photo.webp'), 'image/webp');

  // Plain-text source title helper (never returns a URL or backlink)
  assert.equal(
    getPlainSourceTitle({
      sourceTitle: 'Judul Asli Media',
      sourceUrl: 'https://example.com/read/slug-tidak-dipakai',
    }),
    'Judul Asli Media'
  );
  assert.equal(
    getPlainSourceTitle({
      sourceUrl: 'https://news.example.com/2026/12/prabowo-bahas-ekonomi-pangan-nasional.html',
    }),
    'Prabowo Bahas Ekonomi Pangan Nasional'
  );
  assert.equal(getPlainSourceTitle({ sourceUrl: 'not-a-valid-url' }), '');
  assert.equal(getPlainSourceTitle({}), '');

  // Dedicated /berita/<slug> route + backward-compatible /?artikel=<slug>
  assert.equal(buildArticlePath('tips-strategi-2026'), '/berita/tips-strategi-2026');
  const shareUrl = buildArticleShareUrl('https://termuwo.app', 'tips-strategi-2026');
  assert.equal(shareUrl, 'https://termuwo.app/berita/tips-strategi-2026');

  // Share intents contain title + clear "Baca selengkapnya →" CTA + URL (no summary, no long promo footer)
  const shareItem = {
    slug: 'tips-strategi-2026',
    title: 'Judul Ringkas Berita',
    coverImageUrl: '/articles/krisis-pandemi.webp',
  };
  const expectedMsg =
    'Judul Ringkas Berita\nBaca selengkapnya → https://termuwo.app/berita/tips-strategi-2026';
  const expectedTitleCta = 'Judul Ringkas Berita\nBaca selengkapnya →';
  const waHref = buildArticleShareIntentUrl(shareItem, 'https://termuwo.app', 'wa');
  assert.equal(waHref, `https://wa.me/?text=${encodeURIComponent(expectedMsg)}`);
  assert.equal(
    buildArticleShareIntentUrl(shareItem, 'https://termuwo.app', 'fb'),
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`
  );
  assert.equal(
    buildArticleShareIntentUrl(shareItem, 'https://termuwo.app', 'x'),
    `https://twitter.com/intent/tweet?text=${encodeURIComponent(expectedTitleCta)}&url=${encodeURIComponent(shareUrl)}`
  );
  assert.equal(
    buildArticleShareIntentUrl(shareItem, 'https://termuwo.app', 'tg'),
    `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(expectedTitleCta)}`
  );
  assert.equal(
    buildArticleShareIntentUrl(shareItem, 'https://termuwo.app', 'threads'),
    `https://www.threads.net/intent/post?text=${encodeURIComponent(expectedMsg)}`
  );
  assert.equal(
    buildArticleShareIntentUrl(shareItem, 'https://termuwo.app', 'li'),
    `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`
  );
  assert.equal(
    buildArticleShareIntentUrl(shareItem, 'https://termuwo.app', 'pin'),
    `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}&media=${encodeURIComponent('https://termuwo.app/articles/krisis-pandemi.jpg')}&description=${encodeURIComponent('Judul Ringkas Berita — Baca selengkapnya → Klik tautan.')}`
  );
  assert.equal(parseArticleSlugFromPath(new URL(shareUrl).pathname), 'tips-strategi-2026');
  assert.equal(parseArticleSlugFromPath('/berita/../evil'), null);
  assert.equal(parseArticleSlugFromSearch('?artikel=tips-strategi-2026'), 'tips-strategi-2026');
  assert.equal(parseArticleSlugFromSearch({ artikel: '../bad' }), null);
  assert.equal(
    parseArticleSlugFromLocation('/berita/kabar-terbaru', '?artikel=legacy-slug'),
    'kabar-terbaru'
  );
  assert.equal(
    parseArticleSlugFromLocation('/', '?artikel=legacy-slug'),
    'legacy-slug'
  );

  const badDraft = validateArticleDraft({
    slug: 'uji-artikel',
    title: 'Hi',
    summary: 'Terlalu singkat',
    body: 'Pendek',
    category: 'kabar',
    status: 'published',
    coverImageUrl: '',
  });
  assert.equal(badDraft.valid, false);

  const goodDraft = validateArticleDraft({
    slug: '',
    title: 'Strategi Menang Gelombang 15',
    summary: 'Panduan singkat mengatur ekonomi Padi MBG dan perisai Garuda Danantara.',
    body: 'Paragraf pertama menjelaskan persiapan awal 28 detik pertama dengan baik.\n\nParagraf kedua membahas posisi Sawit Kopdes dan Kuda Prabowo.',
    category: 'strategi',
    status: 'published',
    coverImageUrl: '',
    sourceName: 'Tim TerMuWo',
    sourceUrl: 'https://termuwo.app',
  });
  assert.equal(goodDraft.valid, true);
  assert.equal(goodDraft.normalized?.slug, 'strategi-menang-gelombang-15');
  assert.equal(goodDraft.normalized?.coverImageUrl, DEFAULT_ARTICLE_COVER);

  const paras = splitArticleParagraphs(goodDraft.normalized?.body || '');
  assert.equal(paras.length, 2);
  assert.equal(estimateReadMinutes(goodDraft.normalized?.body || ''), 1);

  const { CURATED_SEED_ARTICLES, findSeedArticleBySlug, mergeArticlesWithSeeds } = await import(
    './seedArticles'
  );
  assert.equal(CURATED_SEED_ARTICLES.length, 11);
  for (const seed of CURATED_SEED_ARTICLES) {
    assert.equal(isValidArticleSlug(seed.slug), true);
    assert.equal(seed.status, 'published');
    assert.match(seed.coverImageUrl, /^\/articles\/[a-z0-9-]+\.webp$/);
    assert.match(seed.sourceUrl || '', /^https:\/\//);
    assert.ok((seed.sourceTitle || '').trim().length >= 10, `Missing sourceTitle on ${seed.slug}`);
    assert.equal(/tautan/i.test(seed.body), false, `Body should not mention tautan in ${seed.slug}`);
    assert.ok(seed.title.length >= 4 && seed.title.length <= 120);
    assert.ok(seed.summary.length >= 10 && seed.summary.length <= 280);
    assert.ok(seed.body.length >= 20 && seed.body.length <= 12000);
  }
  const foundSeed = findSeedArticleBySlug('cek-fakta-isu-jokowi-maju-pilpres-2029-lawan-prabowo');
  assert.ok(foundSeed);
  const cpnsSeed = findSeedArticleBySlug('cpns-2026-diperpanjang-hingga-27-desember-bkn');
  assert.ok(cpnsSeed);
  const merged = mergeArticlesWithSeeds([
    {
      ...CURATED_SEED_ARTICLES[0],
      title: 'Versi Cloud Diperbarui',
    },
  ]);
  assert.equal(merged.length, 11);
  assert.equal(
    merged.find((a) => a.slug === CURATED_SEED_ARTICLES[0].slug)?.title,
    'Versi Cloud Diperbarui'
  );

  // Legal / compliance portal pages
  const {
    EDITORIAL_CONTACT_EMAIL,
    LEGAL_PAGES,
    LEGAL_PAGE_MAP,
    buildLegalPagePath,
    parseLegalSlugFromPath,
  } = await import('./legal');
  assert.equal(/latiefix/i.test(EDITORIAL_CONTACT_EMAIL), false);
  assert.equal(LEGAL_PAGES.length, 6);
  for (const page of LEGAL_PAGES) {
    assert.equal(parseLegalSlugFromPath(buildLegalPagePath(page.slug)), page.slug);
    assert.equal(LEGAL_PAGE_MAP[page.slug].slug, page.slug);
    assert.ok(page.title.length > 0 && page.sections.length > 0);
    for (const sec of page.sections) {
      assert.equal(
        /latiefix/i.test(sec.paragraphs.join(' ') + (sec.bullets || []).join(' ')),
        false,
        `Personal email leaked in legal page ${page.slug}`
      );
    }
  }
  assert.equal(parseLegalSlugFromPath('/berita/test'), null);
  assert.equal(parseLegalSlugFromPath('/bukan-halaman'), null);
});

test('portalLayout deduplicates homepage articles, filters topics/search, and generates valid Google News / RSS XML', async () => {
  const {
    NEWS_BRAND_NAME,
    NEWS_SEO_TITLE,
    NEWS_SEO_DESCRIPTION,
    buildGoogleNewsSitemapXml,
    buildRssFeedXml,
    filterArticlesByTopicAndQuery,
    getActiveCategories,
    getActiveNewsTopics,
    partitionHomeArticles,
  } = await import('./portalLayout');
  const { CURATED_SEED_ARTICLES } = await import('./seedArticles');

  assert.equal(NEWS_BRAND_NAME, 'TerMuWo News');
  assert.match(NEWS_SEO_TITLE, /TerMuWo News/);
  assert.match(NEWS_SEO_DESCRIPTION, /TerMuWo News/);

  // 11 seeded articles -> 1 lead + 3 sidebar + 7 grid (ZERO duplicates)
  const p11 = partitionHomeArticles(CURATED_SEED_ARTICLES);
  assert.equal(p11.lead?.slug, CURATED_SEED_ARTICLES[0].slug);
  assert.equal(p11.sidebarPicks.length, 3);
  assert.equal(p11.grid.length, 7);
  const seen11 = new Set([
    p11.lead?.slug,
    ...p11.sidebarPicks.map((a) => a.slug),
    ...p11.grid.map((a) => a.slug),
  ]);
  assert.equal(seen11.size, 11);

  // Small slice (4 articles) -> 1 lead + 0 sidebar + 3 grid (ZERO duplicates)
  const p4 = partitionHomeArticles(CURATED_SEED_ARTICLES.slice(0, 4));
  assert.equal(p4.lead?.slug, CURATED_SEED_ARTICLES[0].slug);
  assert.equal(p4.sidebarPicks.length, 0);
  assert.equal(p4.grid.length, 3);

  // 9 articles -> 1 lead + 3 sidebar + 5 grid (still ZERO duplicates)
  const nine = Array.from({ length: 9 }, (_, i) => ({
    ...CURATED_SEED_ARTICLES[0],
    slug: `artikel-uji-${i}`,
    title: `Artikel Uji ${i}`,
  }));
  const p9 = partitionHomeArticles(nine);
  assert.equal(p9.lead?.slug, 'artikel-uji-0');
  assert.equal(p9.sidebarPicks.length, 3);
  assert.equal(p9.grid.length, 5);
  const allSlugs9 = [
    p9.lead?.slug,
    ...p9.sidebarPicks.map((a) => a.slug),
    ...p9.grid.map((a) => a.slug),
  ];
  assert.equal(new Set(allSlugs9).size, 9);

  // Duplicate slugs in input are removed cleanly
  const duped = partitionHomeArticles([CURATED_SEED_ARTICLES[0], CURATED_SEED_ARTICLES[0], CURATED_SEED_ARTICLES[1]]);
  assert.equal(duped.lead?.slug, CURATED_SEED_ARTICLES[0].slug);
  assert.equal(duped.grid.length, 1);

  // Curated seed stories populate all 6 active government rubrics including asn-seleksi
  const activeTopics = getActiveNewsTopics(CURATED_SEED_ARTICLES).map((t) => t.id);
  assert.deepEqual(activeTopics, [
    'politik',
    'hukum',
    'ekonomi',
    'pendidikan',
    'asn-seleksi',
    'cek-fakta',
  ]);

  // Topic & live search filtering works accurately (Komdigi/judi online merged into Hukum & KPK)
  const hukumOnly = filterArticlesByTopicAndQuery(CURATED_SEED_ARTICLES, 'hukum', '');
  assert.ok(hukumOnly.some((a) => a.slug === 'kpk-desak-aturan-kekayaan-tak-wajar-revisi-uu-tipikor'));
  assert.ok(hukumOnly.some((a) => a.slug === 'komdigi-lacak-aliran-dana-rekening-judi-online'));
  const komdigiSearch = filterArticlesByTopicAndQuery(CURATED_SEED_ARTICLES, 'all', 'judi online');
  assert.ok(komdigiSearch.some((a) => a.slug === 'komdigi-lacak-aliran-dana-rekening-judi-online'));
  assert.equal(filterArticlesByTopicAndQuery(CURATED_SEED_ARTICLES, 'asn-seleksi', 'zzzz-nonexistent').length, 0);
  const asnOnly = filterArticlesByTopicAndQuery(CURATED_SEED_ARTICLES, 'asn-seleksi', '');
  assert.ok(asnOnly.some((a) => a.slug === 'cpns-2026-diperpanjang-hingga-27-desember-bkn'));

  // Official government recruitment programs match asn-seleksi rubric automatically
  const sppiSample = {
    ...CURATED_SEED_ARTICLES[0],
    slug: 'rekrutmen-sppi-bgn-2026',
    title: 'Rekrutmen SPPI BGN 2026 Resmi Dibuka untuk Lulusan S1',
    summary: 'Badan Gizi Nasional membuka seleksi pengelola SPPG dan PPK di seluruh Indonesia.',
  };
  const stanSample = {
    ...CURATED_SEED_ARTICLES[0],
    slug: 'seleksi-pkn-stan-2026',
    title: 'Jadwal Pendaftaran Sekolah Kedinasan PKN STAN & IPDN 2026',
    summary: 'Calon taruna ikatan dinas wajib mendaftar melalui portal resmi SSCASN BKN.',
  };
  const bpsSample = {
    ...CURATED_SEED_ARTICLES[0],
    slug: 'mitra-statistik-bps-2026',
    title: 'Seleksi Mitra Statistik BPS dan Pendamping Desa TPP 2026 Dibuka',
    summary: 'Pendaftaran resmi melalui Sobat BPS serta pengisian kekosongan TKSK Kemensos.',
  };
  const withRecruitment = [...CURATED_SEED_ARTICLES, sppiSample, stanSample, bpsSample];
  assert.deepEqual(
    getActiveNewsTopics(withRecruitment).map((t) => t.id),
    ['politik', 'hukum', 'ekonomi', 'pendidikan', 'asn-seleksi', 'cek-fakta']
  );
  assert.equal(filterArticlesByTopicAndQuery(withRecruitment, 'asn-seleksi', '').length, 4);

  // Only populated categories returned (no empty Strategi / Update / Opini tabs)
  assert.deepEqual(getActiveCategories(CURATED_SEED_ARTICLES), ['kabar']);
  assert.deepEqual(
    getActiveCategories([
      CURATED_SEED_ARTICLES[0],
      { ...CURATED_SEED_ARTICLES[1], category: 'opini' },
    ]),
    ['kabar', 'opini']
  );

  // Google News sitemap includes only articles <= 48 hours old & escapes XML
  const nowMs = Date.parse('2026-12-22T12:00:00Z');
  const newsXml = buildGoogleNewsSitemapXml(
    'https://termuwo.app',
    'TerMuWo & Co',
    [
      {
        slug: 'terbaru-banget',
        title: 'Berita "Baru" & Hangat',
        summary: 'Ringkasan singkat.',
        category: 'kabar',
        coverImageUrl: '/articles/krisis-pandemi.webp',
        publishedAtMs: nowMs - 2 * 3600 * 1000,
      },
      {
        slug: 'sudah-lama',
        title: 'Berita Lama',
        summary: 'Sudah lewat 48 jam.',
        category: 'kabar',
        coverImageUrl: '/articles/ekonomi-pangan.webp',
        publishedAtMs: nowMs - 72 * 3600 * 1000,
      },
    ],
    nowMs
  );
  assert.match(newsXml, /xmlns:news="http:\/\/www\.google\.com\/schemas\/sitemap-news\/0\.9"/);
  assert.match(newsXml, /terbaru-banget/);
  assert.match(newsXml, /TerMuWo &amp; Co/);
  assert.match(newsXml, /Berita &quot;Baru&quot; &amp; Hangat/);
  assert.match(newsXml, /krisis-pandemi\.jpg/);
  assert.doesNotMatch(newsXml, /sudah-lama/);

  // RSS 2.0 feed contains channel, items, guid, enclosure
  const rssXml = buildRssFeedXml(
    'https://termuwo.app',
    'TerMuWo Berita',
    'Ringkasan berita nasional',
    [
      {
        slug: 'terbaru-banget',
        title: 'Berita Terbaru',
        summary: 'Isi ringkas artikel.',
        category: 'kabar',
        coverImageUrl: '/articles/cek-fakta.webp',
        publishedAtMs: nowMs,
      },
    ]
  );
  assert.match(rssXml, /<rss version="2\.0"/);
  assert.match(rssXml, /https:\/\/termuwo\.app\/rss\.xml/);
  assert.match(rssXml, /https:\/\/termuwo\.app\/berita\/terbaru-banget/);
  assert.match(rssXml, /enclosure url="https:\/\/termuwo\.app\/articles\/cek-fakta\.jpg"/);
});

test('resolveContextualAdCategory maps articles accurately to the 6 core 2027 ad categories', async () => {
  const { resolveContextualAdCategory } = await import('./portalLayout');
  const { findSeedArticleBySlug } = await import('./seedArticles');

  assert.equal(
    resolveContextualAdCategory(findSeedArticleBySlug('anies-soroti-biaya-kuliah-negeri-eskalator-sosial-ekonomi')),
    'pendidikan'
  );
  assert.equal(
    resolveContextualAdCategory(findSeedArticleBySlug('kpk-desak-aturan-kekayaan-tak-wajar-revisi-uu-tipikor')),
    'hukum'
  );
  assert.equal(
    resolveContextualAdCategory(findSeedArticleBySlug('komdigi-lacak-aliran-dana-rekening-judi-online')),
    'digital'
  );
  assert.equal(
    resolveContextualAdCategory(findSeedArticleBySlug('cek-fakta-isu-jokowi-maju-pilpres-2029-lawan-prabowo')),
    'cek-fakta'
  );
  assert.equal(
    resolveContextualAdCategory(findSeedArticleBySlug('megawati-raih-srikandi-2026-pdip-dorong-reformasi-pemilu')),
    'politik'
  );
  assert.equal(
    resolveContextualAdCategory({
      slug: 'uji-ekonomi',
      title: 'Pemerintah Bahas Subsidi Energi & Harga Pangan Nasional',
      summary: 'Evaluasi anggaran dan pasokan beras menuju 2027.',
      body: 'Isi ringkas artikel ekonomi untuk pengujian.',
      category: 'kabar',
      status: 'published',
      coverImageUrl: '/articles/ekonomi-pangan.webp',
      publishedAtMs: Date.now(),
    }),
    'ekonomi'
  );
  assert.equal(
    resolveContextualAdCategory({
      slug: 'uji-cpns',
      title: 'Pendaftaran CPNS 2026 Diperpanjang hingga 27 Desember',
      summary: 'Formasi dokter, guru, dan dosen masih sepi peminat sementara jadwal seleksi tetap.',
      body: 'Isi ringkas artikel CPNS untuk pengujian.',
      category: 'kabar',
      status: 'published',
      coverImageUrl: '/og-banner.webp',
      publishedAtMs: Date.now(),
    }),
    'pendidikan'
  );
  assert.equal(
    resolveContextualAdCategory({
      slug: 'uji-cpns-hoaks',
      title: 'Cek Fakta: Hoaks Tautan Pendaftaran CPNS 2026 Palsu',
      summary: 'BKN memastikan kabar link pendaftaran di luar portal resmi adalah hoaks.',
      body: 'Isi ringkas artikel klarifikasi CPNS untuk pengujian.',
      category: 'kabar',
      status: 'published',
      coverImageUrl: '/og-banner.webp',
      publishedAtMs: Date.now(),
    }),
    'cek-fakta'
  );
});

test('article view counter formatting and Berita Populer ranking work accurately', async () => {
  const {
    formatViewCountCompact,
    formatViewCountIndo,
    normalizeViewCount,
    rankPopularArticles,
  } = await import('./articles');
  const { CURATED_SEED_ARTICLES } = await import('./seedArticles');

  assert.equal(normalizeViewCount(-5), 0);
  assert.equal(normalizeViewCount('abc'), 0);
  assert.equal(normalizeViewCount(42.9), 42);

  assert.equal(formatViewCountCompact(0), '0');
  assert.equal(formatViewCountCompact(12), '12');
  assert.equal(formatViewCountCompact(1250), '1,3 rb');
  assert.equal(formatViewCountCompact(2000), '2 rb');
  assert.equal(formatViewCountCompact(1500000), '1,5 jt');
  assert.equal(formatViewCountIndo(1250), '1,3 rb dibaca');

  const a0 = CURATED_SEED_ARTICLES[0];
  const a1 = CURATED_SEED_ARTICLES[1];
  const a2 = CURATED_SEED_ARTICLES[2];
  const ranked = rankPopularArticles(
    [a0, a1, a2, a1],
    {
      [a0.slug]: 5,
      [a1.slug]: 120,
      [a2.slug]: 40,
    },
    undefined,
    3
  );
  assert.deepEqual(
    ranked.map((r) => [r.article.slug, r.views]),
    [
      [a1.slug, 120],
      [a2.slug, 40],
      [a0.slug, 5],
    ]
  );

  const rankedExcluded = rankPopularArticles(
    [a0, a1, a2],
    {
      [a0.slug]: 5,
      [a1.slug]: 120,
      [a2.slug]: 40,
    },
    a1.slug,
    2
  );
  assert.deepEqual(
    rankedExcluded.map((r) => r.article.slug),
    [a2.slug, a0.slug]
  );
});

test('auto-news RSS parsing, government topic filter, dedupe, rewrite guard, and anti-spam WIB schedule work accurately', async () => {
  const {
    AUTO_NEWS_MIN_COOLDOWN_MS,
    DEFAULT_AUTO_NEWS_CONFIG,
    classifyGovernmentTopic,
    getScheduleEvaluation,
    isDuplicateCandidate,
    parseRssItemsXml,
    sanitizeAutoNewsConfig,
    validateRewrittenArticle,
  } = await import('./autoNews');

  // 1. Config clamping anti-spam (2..6 artikel/hari)
  assert.equal(sanitizeAutoNewsConfig({ dailyTarget: 99 }).dailyTarget, 6);
  assert.equal(sanitizeAutoNewsConfig({ dailyTarget: 0 }).dailyTarget, 2);
  assert.equal(sanitizeAutoNewsConfig({ dailyTarget: 4 }).dailyTarget, 4);

  // 2. RSS parsing strips HTML/CDATA & blocks non-https links
  const xml = `
    <rss><channel>
      <item>
        <title><![CDATA[BKN Umumkan Penyesuaian Jadwal Seleksi CPNS 2026]]></title>
        <link>https://www.antaranews.com/berita/cpns-jadwal-2026</link>
        <description><![CDATA[<p>Pemerintah bersama <b>BKN</b> mengatur ulang tahapan seleksi CASN.</p>]]></description>
        <pubDate>Thu, 24 Dec 2026 01:00:00 GMT</pubDate>
      </item>
      <item>
        <title><![CDATA[Jadwal Bola Liga Inggris Pekan Ini Lengkap]]></title>
        <link>http://insecure.example.com/bola</link>
        <description>Skor pertandingan bola</description>
      </item>
    </channel></rss>
  `;
  const parsed = parseRssItemsXml(xml, 'antara-politik', 'ANTARA News', 10);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'BKN Umumkan Penyesuaian Jadwal Seleksi CPNS 2026');
  assert.equal(parsed[0].description, 'Pemerintah bersama BKN mengatur ulang tahapan seleksi CASN.');

  // 3. Topic filter accepts government/opposition/ASN/KPK/fact-check, rejects noise
  const asnTopic = classifyGovernmentTopic(
    'BKN Perpanjang Pendaftaran PPPK dan CPNS 2026',
    'Formasi guru dan dokter masih terbuka bagi pelamar.'
  );
  assert.equal(asnTopic?.topic, 'asn-seleksi');
  assert.equal(asnTopic?.coverImageUrl, '/articles/auto-asn-seleksi.webp');

  const komdigiTopic = classifyGovernmentTopic(
    'Komdigi Blokir Ribuan Situs Judi Online Terkait Aliran Dana',
    'Penindakan ruang siber bersama BSSN dan Bareskrim.'
  );
  assert.equal(komdigiTopic?.topic, 'hukum');
  assert.equal(komdigiTopic?.coverImageUrl, '/articles/auto-hukum.webp');

  assert.equal(
    classifyGovernmentTopic('Skor Akhir Timnas di Laga Persahabatan Malam Ini', 'Sepak bola nasional'),
    null
  );

  // 4. Deduplication blocks same URL or high title overlap
  assert.equal(
    isDuplicateCandidate(
      {
        title: 'BKN Perpanjang Masa Pendaftaran CPNS 2026 hingga 27 Desember',
        link: 'https://www.cnnindonesia.com/nasional/beda-link',
      },
      [
        {
          slug: 'cpns-2026-diperpanjang',
          title: 'Pendaftaran CPNS 2026 Diperpanjang hingga 27 Desember, Peluang Formasi Sepi Peminat',
          sourceUrl: 'https://www.detik.com/tag/cpns-2026',
        },
      ]
    ),
    true
  );

  // 5. Rewrite validator rejects short/copied/forbidden-word content, accepts crisp rewrite
  const badShort = validateRewrittenArticle(
    { title: 'Judul Baru Cukup Panjang', summary: 'Ringkasan terlalu pendek', body: 'terlalu singkat' },
    'Judul Asli Berbeda Sekali'
  );
  assert.equal(badShort.valid, false);

  const longParagraph =
    'Kebijakan penataan kepegawaian nasional terus disesuaikan guna menjawab kebutuhan layanan dasar di daerah tertinggal dan wilayah perkotaan secara lebih merata.';
  const validRewrite = validateRewrittenArticle(
    {
      title: 'Strategi Pemerintah Menata Ulang Formasi Layanan Publik Tahun Depan',
      summary:
        'Kementerian terkait menyiapkan langkah pemetaan ulang kebutuhan pegawai agar layanan kesehatan dan pendidikan daerah makin merata.',
      body: [longParagraph, longParagraph, longParagraph, longParagraph, longParagraph, longParagraph].join('\n\n'),
    },
    'BKN Dorong Pemerataan Rekrutmen Aparatur Negara'
  );
  assert.equal(validRewrite.valid, true);

  // 6. Anti-spam WIB schedule (default 4/day: 07:00, 11:30, 16:00, 20:30 WIB)
  const noonWib = Date.parse('2026-12-24T12:00:00+07:00');
  const dueEval = getScheduleEvaluation(DEFAULT_AUTO_NEWS_CONFIG, 1, noonWib - AUTO_NEWS_MIN_COOLDOWN_MS - 1000, noonWib);
  assert.equal(dueEval.dueNow, true);

  const cooldownEval = getScheduleEvaluation(DEFAULT_AUTO_NEWS_CONFIG, 1, noonWib - 60_000, noonWib);
  assert.equal(cooldownEval.dueNow, false);

  const cappedEval = getScheduleEvaluation(DEFAULT_AUTO_NEWS_CONFIG, 4, noonWib - AUTO_NEWS_MIN_COOLDOWN_MS - 1000, noonWib);
  assert.equal(cappedEval.dueNow, false);
});
