import { MAX_WAVES } from './rules';
import type { GameRunSummary, PosterVariant } from './types';

export interface ShareCopyBundle {
  title: string;
  headline: string;
  teaser: string;
  fullText: string;
}

export interface PosterPresetOption {
  id: Exclude<PosterVariant, 'auto'>;
  label: string;
  badge:
    | 'Menang'
    | 'Kalah'
    | 'Netral'
    | 'Ajakan'
    | 'Tantangan'
    | 'Formasi'
    | 'Strategi'
    | 'Bos'
    | 'Rekor'
    | 'Kenal';
}

export const POSTER_PRESET_OPTIONS: PosterPresetOption[] = [
  { id: 'victory_sawit', label: 'Hujan Sawit', badge: 'Menang' },
  { id: 'defeat_kuda', label: 'Serbu Kuda', badge: 'Kalah' },
  { id: 'duel_15_wave', label: 'Duel 15 Gel.', badge: 'Netral' },
  { id: 'invite_play', label: 'Ayo Main!', badge: 'Ajakan' },
  { id: 'invite_challenge', label: 'Tantang Raja', badge: 'Tantangan' },
  { id: 'neutral_squad', label: '4 Penjaga', badge: 'Formasi' },
  { id: 'strategy_bom', label: 'Kombo Bom', badge: 'Strategi' },
  { id: 'spotlight_boss', label: '3 Fase Bos', badge: 'Bos' },
  { id: 'record_trophy', label: 'Kartu Rekor', badge: 'Rekor' },
  { id: 'kenal_termuwo', label: 'Arti TerMuWo', badge: 'Kenal' },
];

export function resolvePosterVariant(
  run: Pick<GameRunSummary, 'won'>,
  requested: PosterVariant = 'auto'
): Exclude<PosterVariant, 'auto'> {
  if (requested !== 'auto') return requested;
  return run.won ? 'victory_sawit' : 'defeat_kuda';
}

export function buildShareCopy(
  run: GameRunSummary,
  shareUrl: string,
  variant: PosterVariant = 'auto'
): ShareCopyBundle {
  const player = (run.guardName || 'Penjaga Kebun').trim() || 'Penjaga Kebun';
  const scoreVal = Math.round(run.score || 0).toLocaleString('id-ID');
  const waveReached = Math.max(1, Math.min(MAX_WAVES, run.wave || 1));
  const mode = resolvePosterVariant(run, variant);

  if (mode === 'invite_play') {
    const headline = 'AYO MAIN TERMUWO GRATIS!';
    const teaser =
      `Sudah coba TerMuWo: Termul vs. Terwo? Siasat hebat Sang Presiden mengalahkan Raja Termul gratis (online & offline) di HP, tablet, dan desktop! Tantang Temanmu Kalahkan Raja Termul!`;
    return {
      title: `TerMuWo — ${headline}`,
      headline,
      teaser,
      fullText: `🎮🌴 ${headline} Yuk main TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Susun Padi MBG, Sawit Kopdes, Garuda Danantara & Kuda Prabowo hadapi 15 Gelombang pasukan kodok! Tantang Temanmu Kalahkan Raja Termul sekarang di: ${shareUrl}`,
    };
  }

  if (mode === 'invite_challenge') {
    const headline = 'BERANI KALAHKAN 3 FASE RAJA TERMUL?';
    const teaser =
      `${player} mengundangmu beradu taktik di TerMuWo: Termul vs. Terwo (${scoreVal} ⭐ • Gel. ${waveReached}/${MAX_WAVES})! Tantang Temanmu Kalahkan Raja Termul!`;
    return {
      title: `TerMuWo — ${headline}`,
      headline,
      teaser,
      fullText: `⚔️🐸👑 ${headline} Tantang Temanmu Kalahkan Raja Termul di TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Buktikan formasi Padi MBG, Sawit Kopdes & Garuda Danantara milikmu bisa menaklukkan Gelombang 5, 10, & 15. Rekor ${player}: ${scoreVal} ⭐! Main sekarang: ${shareUrl}`,
    };
  }

  if (mode === 'strategy_bom') {
    const headline = 'TAKTIK PADI MBG & LEDAKAN PENGEBOM!';
    const teaser =
      `Panen Beras cepat dengan Padi MBG lalu sapu kawanan kodok pakai Pengebom 3×3! Skor ${player}: ${scoreVal} ⭐. Tantang Temanmu Kalahkan Raja Termul!`;
    return {
      title: `TerMuWo — ${headline}`,
      headline,
      teaser,
      fullText: `💣🌾 ${headline} Tantang Temanmu Kalahkan Raja Termul di TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Racik energi Padi MBG, tahan laju kodok dengan Garuda Danantara, lalu ledakkan Pengebom di petak padat! Skor ${player}: ${scoreVal} ⭐ (${waveReached}/${MAX_WAVES} Gel.). Mainkan di: ${shareUrl}`,
    };
  }

  if (mode === 'spotlight_boss') {
    const headline = 'WASPADA 3 FASE RAJA TERMUL!';
    const teaser =
      `Kenali 3 Fase Raja Termul di Gelombang 5, 10 & ${MAX_WAVES} bersama pasukan Zirah, Kilat, & Sembur! Tantang Temanmu Kalahkan Raja Termul!`;
    return {
      title: `TerMuWo — ${headline}`,
      headline,
      teaser,
      fullText: `🐸👑 ${headline} Tantang Temanmu Kalahkan Raja Termul di TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Hadapi Bos Fase I (1.100 HP), Amuk Fase II (1.850 HP), hingga Kaisar Final (2.800 HP)! Skor ${player}: ${scoreVal} ⭐. Coba taklukkan: ${shareUrl}`,
    };
  }

  if (mode === 'record_trophy') {
    const headline = `REKOR PENJAGA ${player.toUpperCase()}: ${scoreStrSafe(scoreVal)} POIN!`;
    const teaser =
      `${player} mencatat ${scoreVal} ⭐, menembus Gelombang ${waveReached}/${MAX_WAVES} & menumbangkan ${run.enemiesDefeated} Termul! Tantang Temanmu Kalahkan Raja Termul!`;
    return {
      title: `TerMuWo — ${headline}`,
      headline,
      teaser,
      fullText: `🏆⭐ ${headline} Tantang Temanmu Kalahkan Raja Termul di TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Berani salip rekor ${scoreVal} ⭐ (${run.enemiesDefeated} Termul tumbang di Gelombang ${waveReached}/${MAX_WAVES})? Buktikan sekarang: ${shareUrl}`,
    };
  }

  if (mode === 'kenal_termuwo') {
    const headline = 'APA ITU TERMUWO (TERMUL VS. TERWO)?';
    const teaser =
      `Di medsos, Termul (Ternak Mulyono) & Terwo (Ternak Wowo) populer jadi satire warganet. Di TerMuWo, keduanya berduel seru jadi game strategi 15 gelombang!`;
    return {
      title: `TerMuWo — ${headline}`,
      headline,
      teaser,
      fullText: `📖🎮 ${headline} Di media sosial Indonesia, "Termul" (Ternak Mulyono) & "Terwo" (Ternak Wowo) adalah istilah satire populer warganet. Kini keduanya diadu jenaka dalam TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Susun Padi MBG, Sawit Kopdes, Garuda Danantara & Kuda Prabowo! Tantang Temanmu Kalahkan Raja Termul di: ${shareUrl}`,
    };
  }

  if (mode === 'neutral_squad' || mode === 'duel_15_wave') {
    const headline =
      mode === 'neutral_squad'
        ? 'FORMASI PENJAGA VS PASUKAN TERMUL!'
        : `DUEL ${MAX_WAVES} GELOMBANG TERMUL VS. TERWO!`;
    const teaser = `Penjaga ${player} raih ${scoreVal} ⭐ hingga Gelombang ${waveReached}/${MAX_WAVES} dengan Padi MBG, Sawit Kopdes, Garuda Danantara & Kuda Prabowo. Tantang Temanmu Kalahkan Raja Termul!`;
    return {
      title: `TerMuWo — ${headline}`,
      headline,
      teaser,
      fullText: `🌴🦅🐎 ${headline} Tantang Temanmu Kalahkan Raja Termul di TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Skor ${player}: ${scoreVal} ⭐ (Gelombang ${waveReached}/${MAX_WAVES}) bersama Padi MBG, Sawit Kopdes, Garuda Danantara & Kuda Prabowo. Ikut bertanding gratis: ${shareUrl}`,
    };
  }

  if (run.won || mode === 'victory_sawit') {
    const headline = 'RAJA TERMUL DITUMBANGKAN!';
    const teaser =
      `Pohon Sawit Kopdes menembak jatuh RAJA TERMUL! Penjaga ${player} cetak ${scoreVal} ⭐ di Gelombang ${MAX_WAVES}/${MAX_WAVES}. Tantang Temanmu Kalahkan Raja Termul!`;
    return {
      title: `TerMuWo — ${headline}`,
      headline,
      teaser,
      fullText: `🌴🦅👑 ${headline} Tantang Temanmu Kalahkan Raja Termul di TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Penjaga ${player} melumpuhkan 3 fase RAJA TERMUL lewat Sawit Kopdes & Garuda Danantara dengan skor ${scoreVal} ⭐ (${MAX_WAVES}/${MAX_WAVES} Gelombang). Salip skorku sekarang: ${shareUrl}`,
    };
  }

  const headline = 'RAJA TERMUL MENUNGGANGI KUDA PRABOWO!';
  const teaser =
    `Gawat! RAJA TERMUL menembus barisan & menunggangi Kuda Prabowo di Gelombang ${waveReached}/${MAX_WAVES} (Skor ${player}: ${scoreVal} ⭐). Tantang Temanmu Kalahkan Raja Termul!`;
  return {
    title: `TerMuWo — ${headline}`,
    headline,
    teaser,
    fullText: `🐎🐸👑 ${headline} Tantang Temanmu Kalahkan Raja Termul di TerMuWo: Termul vs. Terwo — game strategi kalahkan Raja Termul (game multi device online dan offline gratis)! Kebun Penjaga ${player} diterobos di Gelombang ${waveReached}/${MAX_WAVES} (skor ${scoreVal} ⭐). Susun Padi MBG, Sawit Kopdes, Garuda Danantara & Kuda Prabowo untuk menaklukkannya: ${shareUrl}`,
  };
}

function scoreStrSafe(scoreVal: string): string {
  return scoreVal || '0';
}

export function formatPosterDomain(shareUrl: string): string {
  const raw = (shareUrl || '').trim();
  if (!raw) return 'https://termuwo.app';
  try {
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const parsed = new URL(normalized);
    const proto = parsed.protocol === 'http:' ? 'http://' : 'https://';
    const cleanPath =
      parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.replace(/\/+$/, '') : '';
    const fullHost = `${parsed.host}${cleanPath}`;
    return fullHost.length <= 38 ? `${proto}${fullHost}` : fullHost;
  } catch {
    const cleaned =
      raw
        .replace(/^https?:\/\//i, '')
        .replace(/[?#].*$/, '')
        .replace(/\/+$/, '') || 'termuwo.app';
    return cleaned.length <= 38 ? `https://${cleaned}` : cleaned;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  tilt = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#F2C94C';
  ctx.strokeStyle = '#5C4D3C';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, 18);
  ctx.lineTo(-42, -20);
  ctx.lineTo(-16, -2);
  ctx.lineTo(0, -32);
  ctx.lineTo(16, -2);
  ctx.lineTo(42, -20);
  ctx.lineTo(36, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#D9433B';
  ctx.beginPath();
  ctx.arc(0, 4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPosterSawitKopdes(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(74, 63, 53, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 92, 56, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#8C6239';
  ctx.strokeStyle = '#4A3420';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, 86);
  ctx.quadraticCurveTo(-10, 26, -8, -18);
  ctx.lineTo(14, -18);
  ctx.quadraticCurveTo(14, 26, 22, 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#5E4025';
  ctx.lineWidth = 3.2;
  for (const ty of [10, 34, 58]) {
    ctx.beginPath();
    ctx.moveTo(-12, ty);
    ctx.lineTo(14, ty);
    ctx.stroke();
  }

  const fronds = [
    [-6, -22, -74, -46, -104, -14],
    [-2, -26, -46, -86, -80, -76],
    [6, -28, 36, -90, 74, -76],
    [10, -22, 76, -48, 108, -12],
    [2, -26, 2, -96, 20, -100],
  ];
  for (const [sx, sy, cx1, cy1, ex, ey] of fronds) {
    ctx.strokeStyle = '#385832';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx1, cy1, ex, ey);
    ctx.stroke();

    ctx.strokeStyle = '#73AD66';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx1, cy1, ex, ey);
    ctx.stroke();
  }

  const fruits = [
    [-14, -6],
    [0, 2],
    [16, -6],
    [6, -14],
    [-8, -15],
  ];
  for (const [fx, fy] of fruits) {
    ctx.fillStyle = '#E86A28';
    ctx.strokeStyle = '#6B2A14';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fx, fy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFC86B';
    ctx.beginPath();
    ctx.arc(fx - 3, fy - 3, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FFFDF5';
  ctx.strokeStyle = '#4A3420';
  ctx.lineWidth = 3.2;
  drawRoundedRect(ctx, -44, 54, 88, 28, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3F6E38';
  ctx.font = '800 16px Fredoka, Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KOPDES', 0, 69);

  ctx.restore();
}

function drawPosterPadiMbg(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(245, 212, 110, 0.35)';
  ctx.beginPath();
  ctx.arc(0, -68, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -68);
  ctx.rotate(-0.35);
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#C9A24D';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const stalks = [
    [-34, -30, -18],
    [-12, -48, -6],
    [14, -46, 8],
    [34, -26, 20],
  ];
  for (const [ex, ey, cx1] of stalks) {
    ctx.strokeStyle = '#5E8F55';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.quadraticCurveTo(cx1, 0, ex, ey);
    ctx.stroke();

    ctx.fillStyle = '#F2C94C';
    ctx.strokeStyle = '#9E7322';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 9, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#FFFDF5';
  ctx.strokeStyle = '#4F8546';
  ctx.lineWidth = 3.5;
  drawRoundedRect(ctx, -36, 18, 72, 26, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3F6E38';
  ctx.font = '800 16px Fredoka, Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MBG', 0, 32);

  ctx.restore();
}

function drawPosterGarudaDanantara(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Aura emas
  ctx.fillStyle = 'rgba(244, 199, 82, 0.25)';
  ctx.beginPath();
  ctx.arc(0, -4, 52, 0, Math.PI * 2);
  ctx.fill();

  // Sayap Emas Terbentang Gagah
  ctx.fillStyle = '#E5A93B';
  ctx.strokeStyle = '#6A3E12';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, -4);
  ctx.quadraticCurveTo(-56, -24, -46, -48);
  ctx.quadraticCurveTo(-30, -34, -14, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(18, -4);
  ctx.quadraticCurveTo(56, -24, 46, -48);
  ctx.quadraticCurveTo(30, -34, 14, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Badan Garuda
  ctx.fillStyle = '#D48B28';
  ctx.strokeStyle = '#6A3E12';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.ellipse(0, 12, 28, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Jambul Garuda
  ctx.fillStyle = '#F7CA54';
  ctx.beginPath();
  ctx.moveTo(-10, -28);
  ctx.lineTo(-16, -48);
  ctx.lineTo(-4, -36);
  ctx.lineTo(2, -52);
  ctx.lineTo(10, -36);
  ctx.lineTo(18, -44);
  ctx.lineTo(12, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Kepala Garuda
  ctx.beginPath();
  ctx.arc(0, -18, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mata & Paruh
  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.arc(-7, -21, 5.2, 0, Math.PI * 2);
  ctx.arc(8, -21, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2A1810';
  ctx.beginPath();
  ctx.arc(-6, -21, 2.7, 0, Math.PI * 2);
  ctx.arc(9, -21, 2.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF0B5';
  ctx.strokeStyle = '#6A3E12';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(10, -16);
  ctx.lineTo(30, -10);
  ctx.lineTo(10, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Perisai Zamrud Danantara
  ctx.fillStyle = '#4E8C4B';
  ctx.strokeStyle = '#FFE082';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.lineTo(18, -2);
  ctx.lineTo(16, 18);
  ctx.lineTo(0, 32);
  ctx.lineTo(-16, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pita DANANTARA
  ctx.fillStyle = '#FFFDF5';
  ctx.strokeStyle = '#6A3E12';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -50, 34, 100, 24, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3F6E38';
  ctx.font = '800 12.5px Fredoka, Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DANANTARA', 0, 46.5);

  ctx.restore();
}

function drawPosterGuardHorse(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, galloping: boolean): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(42, 24, 16, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 74, 86, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3B2316';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(58, -6);
  ctx.quadraticCurveTo(96, -12, 108, 22);
  ctx.stroke();

  ctx.strokeStyle = '#6E3A20';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  const kick = galloping ? 22 : 0;
  ctx.beginPath();
  ctx.moveTo(-40, 22);
  ctx.lineTo(-68 - kick, 58);
  ctx.moveTo(-20, 24);
  ctx.lineTo(-34, 68);
  ctx.moveTo(28, 24);
  ctx.lineTo(44, 68);
  ctx.moveTo(48, 20);
  ctx.lineTo(74 + kick * 0.8, 56);
  ctx.stroke();

  ctx.fillStyle = '#A85C34';
  ctx.strokeStyle = '#4A2B1B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-32, 8);
  ctx.lineTo(-62, -52);
  ctx.lineTo(-88, -42);
  ctx.lineTo(-60, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#A85C34';
  ctx.strokeStyle = '#4A2B1B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 6, 62, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#E8B948';
  ctx.strokeStyle = '#6E4F1D';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, -26, -30, 52, 26, 8);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#3B2316';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-42, -14);
  ctx.lineTo(-60, -52);
  ctx.stroke();

  ctx.fillStyle = '#B5663C';
  ctx.strokeStyle = '#4A2B1B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(-86, -42, 30, 18, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#A85C34';
  ctx.beginPath();
  ctx.moveTo(-72, -56);
  ctx.lineTo(-68, -76);
  ctx.lineTo(-56, -60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.arc(-84, -48, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2A1810';
  ctx.beginPath();
  ctx.arc(-86, -48, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPosterRajaTermul(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  mood: 'triumph' | 'defeated'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (mood === 'defeated') {
    ctx.rotate(0.16);
  }

  ctx.fillStyle = '#A12D26';
  ctx.strokeStyle = '#4A1815';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(38, 28, 30, 20, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#C9423B';
  ctx.strokeStyle = '#4A1815';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.ellipse(8, 8, 60, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F2ACA4';
  ctx.beginPath();
  ctx.ellipse(-10, 22, 38, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#9E2B25';
  ctx.beginPath();
  ctx.arc(26, -12, 10, 0, Math.PI * 2);
  ctx.arc(44, 4, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#4A1815';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, 30);
  ctx.lineTo(-42, 54);
  ctx.stroke();
  ctx.strokeStyle = '#D64D45';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(-26, 30);
  ctx.lineTo(-42, 54);
  ctx.stroke();

  ctx.fillStyle = '#D64D45';
  ctx.strokeStyle = '#4A1815';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.ellipse(-40, -6, 38, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const eyePositions = [
    [-54, -36, 15],
    [-26, -34, 14],
  ];
  for (const [ex, ey, er] of eyePositions) {
    ctx.fillStyle = '#D64D45';
    ctx.strokeStyle = '#4A1815';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (mood === 'defeated') {
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.arc(ex, ey, er * 0.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#2B110F';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(ex - 5, ey - 5);
      ctx.lineTo(ex + 5, ey + 5);
      ctx.moveTo(ex + 5, ey - 5);
      ctx.lineTo(ex - 5, ey + 5);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFE082';
      ctx.beginPath();
      ctx.arc(ex, ey, er * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2B110F';
      ctx.beginPath();
      ctx.ellipse(ex - 2, ey, 3.2, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = '#4A1815';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  if (mood === 'triumph') {
    ctx.arc(-44, 6, 20, 0.15, Math.PI - 0.15);
  } else {
    ctx.ellipse(-44, 10, 12, 7, 0, 0, Math.PI * 2);
  }
  ctx.stroke();

  if (mood === 'triumph') {
    drawCrown(ctx, -34, -56, 0.72, -0.06);
  } else {
    drawCrown(ctx, -10, -68, 0.65, 0.42);
  }

  ctx.restore();
}

function drawPosterPengebom(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Sinar ledakan
  ctx.fillStyle = 'rgba(255, 196, 77, 0.32)';
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    const rad = i % 2 === 0 ? 64 : 34;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Sumbu & percikan api
  ctx.strokeStyle = '#6E4F1D';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(8, -34);
  ctx.quadraticCurveTo(22, -52, 34, -44);
  ctx.stroke();

  ctx.fillStyle = '#FF9F1C';
  ctx.beginPath();
  ctx.arc(36, -43, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFE082';
  ctx.beginPath();
  ctx.arc(36, -43, 5, 0, Math.PI * 2);
  ctx.fill();

  // Badan Pengebom
  ctx.fillStyle = '#2F3640';
  ctx.strokeStyle = '#181C22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 6, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#E85D4A';
  ctx.beginPath();
  ctx.arc(-10, -4, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFDF5';
  ctx.strokeStyle = '#B84A42';
  ctx.lineWidth = 3.2;
  drawRoundedRect(ctx, -46, 30, 92, 24, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#B84A42';
  ctx.font = '800 13px Fredoka, Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PENGEBOM', 0, 42.5);

  ctx.restore();
}

function drawPosterMinionFrog(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  kind: 'termul' | 'armored' | 'fast' | 'spitter'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const bodyCol =
    kind === 'armored'
      ? '#5D6482'
      : kind === 'fast'
      ? '#E89B2D'
      : kind === 'spitter'
      ? '#675096'
      : '#537A48';
  const headCol =
    kind === 'armored'
      ? '#727A9E'
      : kind === 'fast'
      ? '#F5B542'
      : kind === 'spitter'
      ? '#7E63B3'
      : '#638F56';
  const strokeCol =
    kind === 'armored'
      ? '#35384B'
      : kind === 'fast'
      ? '#784A12'
      : kind === 'spitter'
      ? '#33224A'
      : '#293B24';

  ctx.fillStyle = bodyCol;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(6, 10, 26, 20, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (kind === 'armored') {
    ctx.fillStyle = '#9BA7BD';
    ctx.strokeStyle = '#3B4252';
    ctx.beginPath();
    ctx.ellipse(8, 2, 18, 12, -0.1, Math.PI * 0.9, Math.PI * 2.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = headCol;
  ctx.strokeStyle = strokeCol;
  ctx.beginPath();
  ctx.ellipse(-18, 4, 16, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.arc(-22, -10, 6, 0, Math.PI * 2);
  ctx.arc(-10, -9, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1E241C';
  ctx.beginPath();
  ctx.arc(-23, -10, 2.8, 0, Math.PI * 2);
  ctx.arc(-11, -9, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPosterTrophy(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(244, 199, 82, 0.35)';
  ctx.beginPath();
  ctx.arc(0, -14, 70, 0, Math.PI * 2);
  ctx.fill();

  // Pegangan piala
  ctx.strokeStyle = '#9E7322';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(-44, -22, 20, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(44, -22, 20, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // Mangkuk piala
  ctx.fillStyle = '#F7CA54';
  ctx.strokeStyle = '#6A3E12';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-42, -52);
  ctx.lineTo(42, -52);
  ctx.quadraticCurveTo(38, 12, 0, 18);
  ctx.quadraticCurveTo(-38, 12, -42, -52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Batang & alas piala
  ctx.fillRect(-10, 18, 20, 26);
  ctx.strokeRect(-10, 18, 20, 26);
  ctx.fillStyle = '#5C4D3C';
  drawRoundedRect(ctx, -36, 44, 72, 22, 8);
  ctx.fill();

  ctx.fillStyle = '#FFFDF5';
  ctx.font = '900 24px Fredoka, Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, -20);

  ctx.restore();
}

export async function generateSharePoster(
  run: GameRunSummary,
  shareUrl: string,
  variant: PosterVariant = 'auto',
  timestampLabel?: string
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const width = 1080;
  const height = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', blob: null };
  }

  const mode = resolvePosterVariant(run, variant);
  const player = (run.guardName || 'Penjaga Kebun').trim() || 'Penjaga Kebun';
  const scoreStr = Math.round(run.score || 0).toLocaleString('id-ID');
  const waveReached = Math.max(1, Math.min(MAX_WAVES, run.wave || 1));

  const isLightTheme =
    mode === 'victory_sawit' ||
    mode === 'neutral_squad' ||
    mode === 'invite_play' ||
    mode === 'record_trophy' ||
    mode === 'kenal_termuwo';
  const isDuelTheme =
    mode === 'duel_15_wave' || mode === 'invite_challenge' || mode === 'strategy_bom';

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (mode === 'victory_sawit') {
    bgGrad.addColorStop(0, '#FFF6DA');
    bgGrad.addColorStop(0.5, '#E4F0D7');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else if (mode === 'neutral_squad') {
    bgGrad.addColorStop(0, '#EAF4F8');
    bgGrad.addColorStop(0.5, '#E4EED8');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else if (mode === 'invite_play') {
    bgGrad.addColorStop(0, '#FFF5CE');
    bgGrad.addColorStop(0.48, '#DCEFD3');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else if (mode === 'record_trophy') {
    bgGrad.addColorStop(0, '#FFF4C2');
    bgGrad.addColorStop(0.5, '#F5E5B8');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else if (mode === 'kenal_termuwo') {
    bgGrad.addColorStop(0, '#FFF0D6');
    bgGrad.addColorStop(0.5, '#E3F1DF');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else if (mode === 'strategy_bom') {
    bgGrad.addColorStop(0, '#2B3A2E');
    bgGrad.addColorStop(0.52, '#5F4B2B');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else if (mode === 'spotlight_boss') {
    bgGrad.addColorStop(0, '#36191D');
    bgGrad.addColorStop(0.54, '#7A272D');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else if (mode === 'invite_challenge') {
    bgGrad.addColorStop(0, '#1E3529');
    bgGrad.addColorStop(0.52, '#4A6B47');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else if (mode === 'duel_15_wave') {
    bgGrad.addColorStop(0, '#2B3A2E');
    bgGrad.addColorStop(0.52, '#5E7C4B');
    bgGrad.addColorStop(1, '#F4EFE6');
  } else {
    bgGrad.addColorStop(0, '#4E2A26');
    bgGrad.addColorStop(0.55, '#8F463B');
    bgGrad.addColorStop(1, '#F4EFE6');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = isLightTheme ? '#63945B' : '#E5C158';
  ctx.lineWidth = 14;
  drawRoundedRect(ctx, 22, 22, width - 44, height - 44, 42);
  ctx.stroke();

  const headerPillBg =
    mode === 'invite_play'
      ? '#4F8546'
      : mode === 'kenal_termuwo'
      ? '#2F6B55'
      : mode === 'record_trophy'
      ? '#B88924'
      : mode === 'neutral_squad'
      ? '#5E7A65'
      : mode === 'invite_challenge' || mode === 'strategy_bom'
      ? '#C98A2C'
      : isLightTheme
      ? '#4F8546'
      : isDuelTheme
      ? '#8C6D3B'
      : '#D95B52';
  const headerPillText =
    mode === 'victory_sawit'
      ? '👑🌴 KEMENANGAN PENJAGA • TERMUWO'
      : mode === 'neutral_squad'
      ? '🌾🌴🦅🐎 FORMASI LENGKAP • TERMUWO'
      : mode === 'invite_play'
      ? '🎮 GRATIS ONLINE & OFFLINE • TERMUWO'
      : mode === 'invite_challenge'
      ? '🔥 UNDANGAN DUEL STRATEGI • TERMUWO'
      : mode === 'duel_15_wave'
      ? `⚔️🌊 KARTU DUEL ${MAX_WAVES} GELOMBANG • TERMUWO`
      : mode === 'strategy_bom'
      ? '💣🌾 TAKTIK KOMBO & LEDAKAN 3×3 • TERMUWO'
      : mode === 'spotlight_boss'
      ? '🐸👑 PROFIL BOS 3 FASE • TERMUWO'
      : mode === 'record_trophy'
      ? '🏆⭐ KARTU REKOR PENJAGA • TERMUWO'
      : mode === 'kenal_termuwo'
      ? '📖 KENAL TERMUWO • TERMUL VS. TERWO'
      : '🚨🐎 KEBUN DITEROBOS • TERMUWO';

  ctx.fillStyle = headerPillBg;
  drawRoundedRect(ctx, 72, 62, width - 144, 62, 31);
  ctx.fill();

  ctx.fillStyle = '#FFFDF8';
  ctx.font = '800 24px Fredoka, Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headerPillText, width / 2, 94, width - 180);

  const mainHeadline =
    mode === 'victory_sawit'
      ? 'RAJA TERMUL DITUMBANGKAN!'
      : mode === 'neutral_squad'
      ? 'SIAPKAN FORMASI TERBAIKMU!'
      : mode === 'invite_play'
      ? 'AYO MAIN TERMUWO GRATIS!'
      : mode === 'invite_challenge'
      ? 'BERANI HADAPI 3 FASE RAJA TERMUL?'
      : mode === 'duel_15_wave'
      ? run.won
        ? `TAKLUKKAN REKOR ${MAX_WAVES} GELOMBANG!`
        : `BALAS DENDAM DI GELOMBANG ${waveReached}!`
      : mode === 'strategy_bom'
      ? 'RACIK PADI MBG & LEDAKAN PENGEBOM!'
      : mode === 'spotlight_boss'
      ? 'KENALI 3 FASE RAJA TERMUL!'
      : mode === 'record_trophy'
      ? `REKOR PENJAGA: ${scoreStr} POIN!`
      : mode === 'kenal_termuwo'
      ? 'APA ITU TERMUWO (TERMUL VS. TERWO)?'
      : 'RAJA TERMUL NAIK KUDA PRABOWO!';

  const subHeadline =
    mode === 'victory_sawit'
      ? `Pohon Sawit Kopdes menembak tumbang Raja Termul di Gelombang ${MAX_WAVES}!`
      : mode === 'neutral_squad'
      ? `Padi MBG, Sawit Kopdes, Garuda Danantara & Kuda Prabowo bersiaga hadapi Termul!`
      : mode === 'invite_play'
      ? 'TerMuWo: Termul vs. Terwo! Siasat Sang Presiden kalahkan Raja Termul di semua layar.'
      : mode === 'invite_challenge'
      ? `Bisakah formasimu melampaui ${scoreStr} ⭐ milik Penjaga ${player} hingga Gelombang ${MAX_WAVES}?`
      : mode === 'duel_15_wave'
      ? `Penjaga ${player} menorehkan ${scoreStr} ⭐ melawan 3 Fase Raja Termul & Pasukan Kodok!`
      : mode === 'strategy_bom'
      ? `Panen beras cepat lalu sapu gerombolan Termul dengan ledakan 3×3 milik Penjaga ${player}!`
      : mode === 'spotlight_boss'
      ? `Dari Gelombang 5, Amuk Fase II (Gel. 10), hingga Kaisar Final di Gelombang ${MAX_WAVES}!`
      : mode === 'record_trophy'
      ? `${player} menembus Gelombang ${waveReached}/${MAX_WAVES} & menumbangkan ${run.enemiesDefeated} Termul!`
      : mode === 'kenal_termuwo'
      ? 'Satire gaul medsos "Ternak Mulyono" vs "Ternak Wowo" kini jadi game strategi seru!'
      : 'Raja Termul menembus pertahanan & menunggangi Kuda Prabowo!';

  ctx.fillStyle = isLightTheme ? '#3E332A' : '#FFF8EB';
  ctx.font = '900 44px Fredoka, Nunito, system-ui, sans-serif';
  ctx.fillText(mainHeadline, width / 2, 180, width - 130);

  ctx.fillStyle = isLightTheme ? '#5C4D3C' : '#FDE8D7';
  ctx.font = '700 23px Nunito, system-ui, sans-serif';
  ctx.fillText(subHeadline, width / 2, 236, width - 120);

  const sceneX = 68;
  const sceneY = 278;
  const sceneW = width - 136;
  const sceneH = 446;

  ctx.save();
  drawRoundedRect(ctx, sceneX, sceneY, sceneW, sceneH, 34);
  ctx.clip();

  const sceneGrad = ctx.createLinearGradient(0, sceneY, 0, sceneY + sceneH);
  if (mode === 'kenal_termuwo') {
    sceneGrad.addColorStop(0, '#FFF6DA');
    sceneGrad.addColorStop(0.55, '#E4F2DA');
    sceneGrad.addColorStop(1, '#B5CF9F');
  } else if (mode === 'record_trophy') {
    sceneGrad.addColorStop(0, '#FFF5CC');
    sceneGrad.addColorStop(0.55, '#F0DFAA');
    sceneGrad.addColorStop(1, '#B8C99A');
  } else if (mode === 'invite_play' || mode === 'neutral_squad') {
    sceneGrad.addColorStop(0, '#E3F4FD');
    sceneGrad.addColorStop(0.55, '#DDF0CF');
    sceneGrad.addColorStop(1, '#B4CC9E');
  } else if (isLightTheme) {
    sceneGrad.addColorStop(0, '#E9F5FB');
    sceneGrad.addColorStop(0.55, '#DCEBD0');
    sceneGrad.addColorStop(1, '#BDD1A8');
  } else if (mode === 'strategy_bom') {
    sceneGrad.addColorStop(0, '#2F3B2F');
    sceneGrad.addColorStop(0.55, '#66512B');
    sceneGrad.addColorStop(1, '#98AB7D');
  } else if (mode === 'spotlight_boss') {
    sceneGrad.addColorStop(0, '#36171C');
    sceneGrad.addColorStop(0.55, '#732930');
    sceneGrad.addColorStop(1, '#8C9B74');
  } else if (isDuelTheme) {
    sceneGrad.addColorStop(0, '#27382B');
    sceneGrad.addColorStop(0.55, '#4A6B47');
    sceneGrad.addColorStop(1, '#9CB484');
  } else {
    sceneGrad.addColorStop(0, '#5E302C');
    sceneGrad.addColorStop(0.52, '#A65442');
    sceneGrad.addColorStop(1, '#9BA97E');
  }
  ctx.fillStyle = sceneGrad;
  ctx.fillRect(sceneX, sceneY, sceneW, sceneH);

  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(79,122,72,0.12)';
    ctx.fillRect(sceneX + i * (sceneW / 6), sceneY + sceneH - 135, sceneW / 6, 135);
  }

  if (mode === 'strategy_bom') {
    // Angle Strategi: Padi MBG + Garuda + Ledakan Pengebom menghajar 3 kodok
    drawPosterPadiMbg(ctx, sceneX + 145, sceneY + 292, 1.15);
    drawPosterGarudaDanantara(ctx, sceneX + 310, sceneY + 288, 1.25);
    drawPosterPengebom(ctx, sceneX + 520, sceneY + 276, 1.48);
    drawPosterMinionFrog(ctx, sceneX + 695, sceneY + 235, 1.15, 'termul');
    drawPosterMinionFrog(ctx, sceneX + 795, sceneY + 286, 1.22, 'armored');
    drawPosterMinionFrog(ctx, sceneX + 740, sceneY + 334, 1.12, 'fast');

    ctx.fillStyle = '#D95B52';
    drawRoundedRect(ctx, sceneX + 24, sceneY + 22, 340, 46, 23);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 20px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💣 KOMBO PANEN + LEDAKAN 3×3!', sceneX + 194, sceneY + 46);
  } else if (mode === 'spotlight_boss') {
    // Angle Profil Bos: Pasukan kodok elit + Raja Termul raksasa + label 3 fase
    drawPosterMinionFrog(ctx, sceneX + 125, sceneY + 305, 1.12, 'termul');
    drawPosterMinionFrog(ctx, sceneX + 255, sceneY + 280, 1.18, 'armored');
    drawPosterMinionFrog(ctx, sceneX + 385, sceneY + 312, 1.14, 'fast');
    drawPosterMinionFrog(ctx, sceneX + 515, sceneY + 275, 1.2, 'spitter');
    drawPosterRajaTermul(ctx, sceneX + 742, sceneY + 266, 1.62, 'triumph');

    const phases = [
      ['FASE I · GEL. 5', '1.100 HP'],
      ['FASE II · GEL. 10', '1.850 HP'],
      ['FINAL · GEL. 15', '2.800 HP'],
    ];
    phases.forEach(([title, hp], idx) => {
      const bx = sceneX + 24 + idx * 195;
      ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
      drawRoundedRect(ctx, bx, sceneY + 22, 182, 50, 16);
      ctx.fill();
      ctx.fillStyle = '#B84A42';
      ctx.font = '800 14px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, bx + 91, sceneY + 38);
      ctx.fillStyle = '#4A3F35';
      ctx.font = '800 13px Nunito, sans-serif';
      ctx.fillText(hp, bx + 91, sceneY + 56);
    });
  } else if (mode === 'record_trophy') {
    // Angle Rekor Penjaga: Piala Emas + Garuda Danantara + Sawit Kopdes
    drawPosterSawitKopdes(ctx, sceneX + 190, sceneY + 266, 1.28);
    drawPosterTrophy(ctx, sceneX + 472, sceneY + 254, 1.5);
    drawPosterGarudaDanantara(ctx, sceneX + 754, sceneY + 280, 1.38);

    ctx.fillStyle = '#B88924';
    drawRoundedRect(ctx, sceneX + 24, sceneY + 22, 344, 46, 23);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 20px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🏆 REKOR ${scoreStr} POIN!`, sceneX + 196, sceneY + 46);
  } else if (mode === 'kenal_termuwo') {
    // Angle Pengenalan TerMuWo: Edukasi jenaka Termul ("Ternak Mulyono") vs Terwo ("Ternak Wowo")
    const cardW = 410;
    const cardH = 312;
    const leftCardX = sceneX + 24;
    const rightCardX = sceneX + sceneW - cardW - 24;
    const cardY = sceneY + 86;

    // Top banner
    ctx.fillStyle = '#2F6B55';
    drawRoundedRect(ctx, sceneX + 24, sceneY + 20, sceneW - 48, 46, 23);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 19px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📖 KAMUS MEME NUSANTARA JADI DUEL STRATEGI 15 GELOMBANG', sceneX + sceneW / 2, sceneY + 44);

    // Kartu Kiri: Kubu TERWO ("Ternak Wowo")
    ctx.fillStyle = 'rgba(255, 253, 248, 0.94)';
    ctx.strokeStyle = '#4F8546';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, leftCardX, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4F8546';
    drawRoundedRect(ctx, leftCardX + 18, cardY + 14, cardW - 36, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 18px Fredoka, Nunito, sans-serif';
    ctx.fillText('🌿 TERWO • "Ternak Wowo"', leftCardX + cardW / 2, cardY + 33);

    drawPosterGuardHorse(ctx, leftCardX + 95, cardY + 175, 0.95, false);
    drawPosterSawitKopdes(ctx, leftCardX + 215, cardY + 142, 0.95);
    drawPosterGarudaDanantara(ctx, leftCardX + 330, cardY + 170, 0.95);

    ctx.fillStyle = '#3E332A';
    ctx.font = '800 16px Nunito, sans-serif';
    ctx.fillText('Kubu Penjaga Kebun Sang Presiden:', leftCardX + cardW / 2, cardY + 258);
    ctx.fillStyle = '#4F8546';
    ctx.font = '700 15px Nunito, sans-serif';
    ctx.fillText('MBG, Sawit Kopdes, Danantara & Kuda', leftCardX + cardW / 2, cardY + 284);

    // Kartu Kanan: Kubu TERMUL ("Ternak Mulyono")
    ctx.fillStyle = 'rgba(255, 253, 248, 0.94)';
    ctx.strokeStyle = '#C94A42';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, rightCardX, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#B84A42';
    drawRoundedRect(ctx, rightCardX + 18, cardY + 14, cardW - 36, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 18px Fredoka, Nunito, sans-serif';
    ctx.fillText('🐸 TERMUL • "Ternak Mulyono"', rightCardX + cardW / 2, cardY + 33);

    drawPosterMinionFrog(ctx, rightCardX + 115, cardY + 180, 1.05, 'termul');
    drawPosterRajaTermul(ctx, rightCardX + 285, cardY + 160, 1.08, 'triumph');

    ctx.fillStyle = '#3E332A';
    ctx.font = '800 16px Nunito, sans-serif';
    ctx.fillText('Pasukan Penyerbu 15 Gelombang:', rightCardX + cardW / 2, cardY + 258);
    ctx.fillStyle = '#B84A42';
    ctx.font = '700 15px Nunito, sans-serif';
    ctx.fillText('Kodok Lincah, Zirah, Sembur & Raja Termul', rightCardX + cardW / 2, cardY + 284);

    // Lencana VS di tengah
    ctx.fillStyle = '#FFE082';
    ctx.strokeStyle = '#5C4D3C';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sceneX + sceneW / 2, cardY + 150, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B84A42';
    ctx.font = '900 32px Fredoka, Nunito, sans-serif';
    ctx.fillText('VS', sceneX + sceneW / 2, cardY + 152);
  } else if (mode === 'neutral_squad' || mode === 'invite_play') {
    // Barisan lengkap 4 unit penjaga + Raja Termul bersiap di sisi kanan
    drawPosterGuardHorse(ctx, sceneX + 128, sceneY + 305, 1.05, false);
    drawPosterPadiMbg(ctx, sceneX + 266, sceneY + 294, 0.98);
    drawPosterSawitKopdes(ctx, sceneX + 408, sceneY + 250, 1.24);
    drawPosterGarudaDanantara(ctx, sceneX + 558, sceneY + 292, 1.18);
    drawPosterRajaTermul(ctx, sceneX + 782, sceneY + 276, 1.38, 'triumph');

    // Badge VS lembut di tengah-atas
    ctx.fillStyle = mode === 'invite_play' ? '#4F8546' : '#5E7A65';
    drawRoundedRect(ctx, sceneX + 24, sceneY + 22, 344, 46, 23);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 20px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      mode === 'invite_play' ? '📱💻 GRATIS DI SEMUA PERANGKAT!' : '🌾🌴🦅🐎 TIM PENJAGA KEBUN',
      sceneX + 196,
      sceneY + 46
    );
  } else if (mode === 'invite_challenge') {
    // Poster tantangan VS epik: Sawit + Garuda vs Raja Termul
    drawPosterSawitKopdes(ctx, sceneX + 188, sceneY + 256, 1.32);
    drawPosterGarudaDanantara(ctx, sceneX + 356, sceneY + 286, 1.32);

    ctx.fillStyle = '#FFE082';
    ctx.strokeStyle = '#5C4D3C';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sceneX + 516, sceneY + 215, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B84A42';
    ctx.font = '900 36px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VS', sceneX + 516, sceneY + 218);

    drawPosterRajaTermul(ctx, sceneX + 738, sceneY + 266, 1.54, 'triumph');

    ctx.fillStyle = '#C98A2C';
    drawRoundedRect(ctx, sceneX + 24, sceneY + 22, 340, 46, 23);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 20px Fredoka, Nunito, sans-serif';
    ctx.fillText('👑 BOS GELOMBANG 5 • 10 • 15!', sceneX + 194, sceneY + 46);
  } else if (mode === 'victory_sawit' || (mode === 'duel_15_wave' && run.won)) {
    drawPosterPadiMbg(ctx, sceneX + 122, sceneY + 294, 1.05);
    drawPosterSawitKopdes(ctx, sceneX + 278, sceneY + 252, 1.38);
    drawPosterGarudaDanantara(ctx, sceneX + 434, sceneY + 302, 1.15);

    const shots = [
      [sceneX + 356, sceneY + 214, 16],
      [sceneX + 474, sceneY + 206, 18],
      [sceneX + 592, sceneY + 214, 21],
    ];
    ctx.strokeStyle = '#F2C94C';
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(sceneX + 320, sceneY + 218);
    ctx.lineTo(sceneX + 642, sceneY + 214);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const [bx, by, br] of shots) {
      ctx.fillStyle = '#E86A28';
      ctx.strokeStyle = '#6B2A14';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(bx, by, br * 1.15, br * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFC86B';
      ctx.beginPath();
      ctx.arc(bx + 4, by - 4, br * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#FFE082';
    ctx.strokeStyle = '#D95B52';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const ang = (p * Math.PI) / 5;
      const rad = p % 2 === 0 ? 48 : 22;
      const sx = sceneX + 650 + Math.cos(ang) * rad;
      const sy = sceneY + 214 + Math.sin(ang) * rad;
      if (p === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPosterRajaTermul(ctx, sceneX + 755, sceneY + 286, 1.48, 'defeated');

    ctx.fillStyle = '#5E8F55';
    drawRoundedRect(ctx, sceneX + sceneW - 295, sceneY + 22, 271, 46, 23);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 21px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎯 KOPDES STRIKE!', sceneX + sceneW - 159, sceneY + 46);
  } else {
    // Raja Termul Menembus Kebun & Menunggangi Kuda Penjaga
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.45)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const [lx, ly, lw] of [
      [sceneX + 540, sceneY + 124, 240],
      [sceneX + 590, sceneY + 186, 280],
      [sceneX + 520, sceneY + 258, 310],
      [sceneX + 610, sceneY + 324, 250],
    ]) {
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + lw, ly);
      ctx.stroke();
    }

    for (const [dx, dy, dr] of [
      [sceneX + 635, sceneY + 340, 26],
      [sceneX + 685, sceneY + 326, 34],
      [sceneX + 742, sceneY + 342, 22],
      [sceneX + 792, sceneY + 332, 28],
    ]) {
      ctx.fillStyle = 'rgba(244, 239, 230, 0.55)';
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#8C6239';
    ctx.strokeStyle = '#4A3420';
    ctx.lineWidth = 4;
    ctx.save();
    ctx.translate(sceneX + 790, sceneY + 326);
    ctx.rotate(0.45);
    drawRoundedRect(ctx, -12, -52, 24, 86, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawPosterGuardHorse(ctx, sceneX + 436, sceneY + 278, 1.85, true);
    drawPosterRajaTermul(ctx, sceneX + 462, sceneY + 162, 1.32, 'triumph');

    ctx.fillStyle = '#D95B52';
    drawRoundedRect(ctx, sceneX + 24, sceneY + 22, 320, 46, 23);
    ctx.fill();
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 21px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🐎👑 KEBUN DIKUASAI!', sceneX + 184, sceneY + 46);
  }

  ctx.restore();

  ctx.strokeStyle = isLightTheme ? '#9BB889' : '#E5C158';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, sceneX, sceneY, sceneW, sceneH, 34);
  ctx.stroke();

  const statsY = 742;
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = '#D4C5B0';
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, 68, statsY, width - 136, 172, 28);
  ctx.fill();
  ctx.stroke();

  const cols =
    mode === 'invite_play'
      ? [
          { label: 'MODE MAIN', value: 'Offline/Online', color: '#4F8546' },
          { label: 'PERANGKAT', value: 'HP/Tab/PC', color: '#5C4D3C' },
          { label: 'GELOMBANG', value: `${MAX_WAVES} Ronde`, color: '#B84A42' },
          { label: 'REKOR PENJAGA', value: `${scoreStr} ⭐`, color: '#8C6D3B' },
        ]
      : mode === 'kenal_termuwo'
      ? [
          { label: 'ARTI TERMUL', value: 'Ternak Mulyono', color: '#B84A42' },
          { label: 'ARTI TERWO', value: 'Ternak Wowo', color: '#4F8546' },
          { label: 'GABUNGAN', value: 'TerMuWo!', color: '#8C6D3B' },
          { label: 'SKOR KAMU', value: `${scoreStr} ⭐`, color: '#5C4D3C' },
        ]
      : [
          { label: 'PENJAGA KEBUN', value: player, color: '#4A3F35' },
          { label: 'TOTAL SKOR', value: `${scoreStr} ⭐`, color: '#5E8F55' },
          { label: 'GELOMBANG', value: `${waveReached} / ${MAX_WAVES}`, color: '#B84A42' },
          { label: 'TERMUL TUMBANG', value: `${run.enemiesDefeated} 🐸`, color: '#8C6D3B' },
        ];
  const colW = (width - 136) / 4;
  cols.forEach((col, i) => {
    const cx = 68 + colW * (i + 0.5);
    if (i > 0) {
      ctx.strokeStyle = '#EAE0D2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(68 + colW * i, statsY + 26);
      ctx.lineTo(68 + colW * i, statsY + 146);
      ctx.stroke();
    }
    ctx.fillStyle = '#8C7A68';
    ctx.font = '800 17px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(col.label, cx, statsY + 50);

    ctx.fillStyle = col.color;
    ctx.font = '900 28px Fredoka, Nunito, system-ui, sans-serif';
    ctx.fillText(col.value.slice(0, 16), cx, statsY + 106);
  });

  const ctaY = 934;
  ctx.fillStyle = isLightTheme ? '#4F7A48' : isDuelTheme ? '#3F5E3D' : '#A93E37';
  drawRoundedRect(ctx, 68, ctaY, width - 136, 258, 30);
  ctx.fill();

  ctx.fillStyle = '#FFFDF8';
  ctx.font = '900 30px Fredoka, Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    mode === 'invite_play'
      ? '🌴 AYO MAIN TERMUWO — GRATIS!'
      : mode === 'kenal_termuwo'
      ? '📖 KENALAN & MAIN TERMUWO: TERMUL VS. TERWO!'
      : '🔥 TANTANG TEMANMU KALAHKAN RAJA TERMUL!',
    width / 2,
    ctaY + 38,
    width - 170
  );

  ctx.fillStyle = '#FFF3D6';
  ctx.font = '700 21px Nunito, system-ui, sans-serif';
  ctx.fillText(
    mode === 'invite_play'
      ? 'Siasat hebat Sang Presiden kalahkan Raja Termul! Racik MBG, Kopdes & Danantara!'
      : mode === 'strategy_bom'
      ? 'Panen beras Padi MBG, tahan laju kodok & sapu petak padat dengan Pengebom 3×3!'
      : mode === 'spotlight_boss'
      ? 'Hadapi Raja Termul Fase I (Gel. 5), Amuk Fase II (Gel. 10) & Kaisar Final (Gel. 15)!'
      : mode === 'record_trophy'
      ? `Rekor Penjaga ${player}: ${scoreStr} ⭐ • Tembus Gelombang ${waveReached}/${MAX_WAVES}!`
      : mode === 'kenal_termuwo'
      ? 'Duel jenaka Termul vs. Terwo — dari obrolan viral medsos ke arena strategi 15 gelombang!'
      : mode === 'invite_challenge' || mode === 'neutral_squad'
      ? `Berani salip skor ${scoreStr} ⭐ milik Penjaga ${player} & kalahkan 3 Fase Raja Termul?`
      : run.won
      ? `Buktikan apakah formasimu sanggup menyalip rekor ${MAX_WAVES} Gelombang!`
      : 'Raja Termul kabur menunggangi Kuda Prabowo! Buktikan strategimu bersama Garuda Danantara!',
    width / 2,
    ctaY + 76,
    width - 170
  );

  // Kotak Alamat Domain Kontras Tinggi agar sangat jelas dibaca di ukuran thumbnail & layar HP
  const domainBoxX = 96;
  const domainBoxY = ctaY + 102;
  const domainBoxW = width - 192;
  const domainBoxH = 88;
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = '#FFE082';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, domainBoxX, domainBoxY, domainBoxW, domainBoxH, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isLightTheme || isDuelTheme ? '#2F6B55' : '#B84A42';
  ctx.font = '900 16px Nunito, system-ui, sans-serif';
  ctx.fillText(
    '🌐 MAIN GRATIS DI BROWSER — BUKA ALAMAT DOMAIN INI:',
    width / 2,
    domainBoxY + 24,
    domainBoxW - 40
  );

  const displayDomain = formatPosterDomain(shareUrl);
  ctx.fillStyle = '#142419';
  ctx.font = '900 32px Fredoka, Nunito, system-ui, sans-serif';
  ctx.fillText(displayDomain, width / 2, domainBoxY + 60, domainBoxW - 44);

  if (timestampLabel) {
    ctx.fillStyle = '#FFF8EB';
    ctx.font = '700 18px Nunito, system-ui, sans-serif';
    ctx.fillText(`📅 ${timestampLabel}`, width / 2, ctaY + 224, width - 170);
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png');
  });

  return { dataUrl, blob };
}
