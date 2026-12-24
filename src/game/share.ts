import { MAX_WAVES, sanitizeGuardName } from './rules';
import type { GameRunSummary } from './types';

export interface FriendChallenge {
  challengerName: string;
  score: number;
  wave: number;
  won: boolean;
}

export interface DynamicOgMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  ogUrl: string;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  imageType: string;
}

export function sanitizeChallengerName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return sanitizeGuardName(raw.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' '));
}

export function escapeHtmlAttr(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function normalizeBaseOrigin(rawUrl: string): string {
  const cleaned = (rawUrl || '').trim();
  if (!cleaned) return 'https://termuwo.app';
  try {
    const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'https://termuwo.app';
    }
    return parsed.origin;
  } catch {
    return 'https://termuwo.app';
  }
}

export function buildChallengeUrl(
  baseUrl: string,
  run: Pick<GameRunSummary, 'guardName' | 'score' | 'wave' | 'won'>,
  maxWaves: number = MAX_WAVES
): string {
  const origin = normalizeBaseOrigin(baseUrl);
  const name = sanitizeChallengerName(run.guardName);
  const safeMaxWaves = Math.max(MAX_WAVES, Math.min(50, Math.round(Number(maxWaves) || MAX_WAVES)));
  const score = Math.max(0, Math.min(200_000_000, Math.round(Number(run.score) || 0)));
  const wave = Math.max(1, Math.min(safeMaxWaves, Math.round(Number(run.wave) || 1)));

  if (name.length < 2) {
    return `${origin}/`;
  }

  const params = new URLSearchParams();
  params.set('tantang', name);
  params.set('skor', String(score));
  params.set('gel', String(wave));
  params.set('menang', run.won ? '1' : '0');
  return `${origin}/?${params.toString()}`;
}

export function parseChallengeFromSearch(
  input: string | Record<string, unknown> | null | undefined,
  maxWaves: number = MAX_WAVES
): FriendChallenge | null {
  if (!input) return null;

  let rawName: unknown;
  let rawScore: unknown;
  let rawWave: unknown;
  let rawWon: unknown;

  if (typeof input === 'string') {
    const query = input.startsWith('?') ? input.slice(1) : input;
    if (!query) return null;
    const params = new URLSearchParams(query);
    rawName = params.get('tantang');
    rawScore = params.get('skor');
    rawWave = params.get('gel');
    rawWon = params.get('menang');
  } else if (typeof input === 'object') {
    rawName = input.tantang;
    rawScore = input.skor;
    rawWave = input.gel;
    rawWon = input.menang;
  } else {
    return null;
  }

  const challengerName = sanitizeChallengerName(Array.isArray(rawName) ? rawName[0] : rawName);
  if (challengerName.length < 2) return null;

  const scoreStr = String(Array.isArray(rawScore) ? rawScore[0] : rawScore ?? '').trim();
  const parsedScore = scoreStr === '' ? NaN : Number(scoreStr);
  if (!Number.isFinite(parsedScore) || parsedScore < 0) return null;
  const score = Math.max(0, Math.min(200_000_000, Math.round(parsedScore)));

  const safeMaxWaves = Math.max(MAX_WAVES, Math.min(50, Math.round(Number(maxWaves) || MAX_WAVES)));
  const waveStr = String(Array.isArray(rawWave) ? rawWave[0] : rawWave ?? '').trim();
  const parsedWave = waveStr === '' ? 1 : Number(waveStr);
  const wave = Number.isFinite(parsedWave)
    ? Math.max(1, Math.min(safeMaxWaves, Math.round(parsedWave)))
    : 1;

  const wonRaw = String(Array.isArray(rawWon) ? rawWon[0] : rawWon ?? '').trim().toLowerCase();
  const won = wonRaw === '1' || wonRaw === 'true';

  return { challengerName, score, wave, won };
}

export function buildDynamicOgMeta(
  originInput: string,
  challenge: FriendChallenge | null,
  gameTitle = 'TerMuWo: Termul vs. Terwo',
  maxWaves: number = MAX_WAVES
): DynamicOgMeta {
  const origin = normalizeBaseOrigin(originInput);
  const canonicalUrl = `${origin}/`;
  const imageUrl = `${origin}/og-banner.jpg`;

  if (challenge) {
    const scoreFormatted = challenge.score.toLocaleString('id-ID');
    const safeMaxWaves = Math.max(MAX_WAVES, Math.round(Number(maxWaves) || MAX_WAVES));
    const ogUrl = buildChallengeUrl(
      origin,
      {
        guardName: challenge.challengerName,
        score: challenge.score,
        wave: challenge.wave,
        won: challenge.won,
      },
      safeMaxWaves
    );
    const title = challenge.won
      ? `${challenge.challengerName} Menang ${scoreFormatted} ⭐ di ${gameTitle}!`
      : `Tantangan ${challenge.challengerName}: ${scoreFormatted} ⭐ di ${gameTitle}`;
    const description = challenge.won
      ? `${challenge.challengerName} berhasil menumbangkan Raja Termul (Gel. ${challenge.wave}/${safeMaxWaves}, skor ${scoreFormatted} ⭐). Berani melampaui rekornya? Main gratis sekarang!`
      : `${challenge.challengerName} mencapai Gelombang ${challenge.wave}/${safeMaxWaves} dengan skor ${scoreFormatted} ⭐. Bisa kalahkan Raja Termul dan salip skornya? Main gratis sekarang!`;
    return {
      title,
      description,
      canonicalUrl,
      ogUrl,
      imageUrl,
      imageWidth: 1200,
      imageHeight: 630,
      imageType: 'image/jpeg',
    };
  }

  return {
    title: `${gameTitle} - Siasat Hebat Sang Presiden Mengalahkan Raja Termul`,
    description:
      'Mainkan TerMuWo: Termul vs. Terwo, game strategi siasat hebat Sang Presiden mengalahkan Raja Termul! Game multi device online & offline gratis bersama Padi MBG, Sawit Kopdes, Garuda Danantara & Kuda Prabowo.',
    canonicalUrl,
    ogUrl: canonicalUrl,
    imageUrl,
    imageWidth: 1200,
    imageHeight: 630,
    imageType: 'image/jpeg',
  };
}
