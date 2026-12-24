import React, { useState } from 'react';
import { DEFAULT_RUNTIME_CONFIG, type AdSettingsConfig } from '../game/config';
import { MAX_SUN_POINTS_PER_WAVE, MAX_WAVES, formatDeviceBadge, formatLeaderboardTimeLabel } from '../game/rules';
import type { LeaderboardEntry } from '../game/types';
import { SmartLinkSponsorButton } from './AdSlots';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  ads?: AdSettingsConfig;
  maxWaves?: number;
}

export const HelpModal: React.FC<HelpModalProps> = ({
  open,
  onClose,
  ads = DEFAULT_RUNTIME_CONFIG.ads,
  maxWaves = MAX_WAVES,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-[#3A2A22]/65 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="w-full max-w-lg mx-auto bg-[#F4EFE6] border-2 border-[#D4C5B0] rounded-3xl p-4 sm:p-5 shadow-2xl max-h-[88dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-[#D4C5B0] pb-2.5 mb-3">
          <h3 id="help-modal-title" className="font-cozy font-bold text-base sm:text-lg text-[#4A3F35]">
            📖 Cara Bermain &amp; Rincian {maxWaves} Gelombang
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="w-8 h-8 rounded-full bg-[#EAE0D2] hover:bg-[#DFD2C0] font-bold text-[#5C4D3C] flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto cozy-scroll pr-1 flex flex-col gap-3 text-xs text-[#5C4D3C]">
          <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-3">
            <div className="font-cozy font-bold text-sm text-[#5E8F55] mb-1.5">
              1. Persiapan &amp; Barisan Penjaga Kebun
            </div>
            <p className="text-[#6E5D4B] mb-2 leading-relaxed">
              Kamu punya waktu <strong>28 detik persiapan</strong> di awal ronde untuk menyusun
              formasi sebelum gelombang pertama tiba. Centang <strong>Auto 🌾</strong> agar{' '}
              <strong>Butiran Beras</strong> langsung terkumpul otomatis.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] mb-2">
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">
                <strong>🌾 MBG — Padi (🌾 50):</strong> Rumpun padi penghasil{' '}
                <strong>Butiran Beras</strong> berkala sebagai modal pasukan.
              </div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">
                <strong>🌴 Kopdes — Sawit (🌾 100):</strong> Pohon sawit yang melontarkan{' '}
                <strong>Buah Sawit</strong> ke musuh di jalurnya.
              </div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">
                <strong>🦅 Danantara — Garuda (🌾 50):</strong> Garuda penjaga kebun (520 HP)
                penahan lompatan &amp; semburan skill seluruh kodok!
              </div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">
                <strong>💣 Pengebom (🌾 125):</strong> Ledakan area 3×3 petak untuk menyapu
                gerombolan kodok.
              </div>
            </div>
            <p className="text-[11px] text-[#6E5D4B]">
              <strong>Sekop — Cabut / Gali &amp; Hapus (🌾 15):</strong> Mengangkat &amp; menghapus
              objek di petak agar bisa diganti formasi baru. <strong>Pintasan:</strong> tombol{' '}
              <strong>1–5</strong> pilih unit, <strong>P</strong> Jeda, <strong>Esc</strong> batal.
            </p>
          </div>

          <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-3">
            <div className="font-cozy font-bold text-sm text-[#B84A42] mb-1">
              2. Alur {maxWaves} Gelombang &amp; Skill Serangan Semua Kodok
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[#6E5D4B]">
              <li>
                <strong>🐎 Kuda Prabowo:</strong> Siaga 1 kali di ujung kiri tiap jalur untuk
                menerjang kodok penyerbu. Namun jika jalur kosong ditembus lagi—atau{' '}
                <strong>Raja Termul</strong> menyentuhnya—kebun akan jebol!
              </li>
              <li>
                <strong>Gelombang 1–4 — Kodok Termul Lincah:</strong> Melompat parabolik di 5 jalur
                kebun; mulai <strong>Gelombang 3+</strong> melepaskan skill{' '}
                <strong>Cambuk Lendir Mini</strong> jarak dekat-menengah!
              </li>
              <li>
                <strong>Gelombang 5 — Raja Termul Pertama (Fase I):</strong> Muncul di{' '}
                <strong>jalur acak</strong> (1.100 HP) bersenjata <strong>Semburan Lumpur Raja</strong>!
                Tersedia <strong>10 detik persiapan lanjutan</strong> setelah ia tumbang.
              </li>
              <li>
                <strong>Gelombang 6–9 — Kodok Zirah, Kilat, &amp; Sembur:</strong> Setiap jenis kodok
                membawa skill aktif—<strong>Hantaman Perisai &amp; Serpihan Baja</strong> (Zirah),{' '}
                <strong>Terkam Kilat &amp; Bola Petir</strong> (Kilat), hingga{' '}
                <strong>Bola Lumpur Beracun</strong> (Kodok Sembur). Pasang{' '}
                <strong>Garuda Danantara</strong> di baris depan!
              </li>
              <li>
                <strong>Gelombang 10 — Raja Termul Kedua (Amuk Fase II):</strong> Bos 1.850 HP di{' '}
                <strong>jalur acak</strong> dengan skill <strong>Semburan Ganda 2 Jalur</strong>{' '}
                (diikuti 10 detik persiapan akhir).
              </li>
              <li>
                <strong>Gelombang 11–14 — Pasukan Elit Skala Penuh:</strong> Kodok Sembur melepas{' '}
                <strong>Semburan Ganda Beruntun</strong> bersama serbuan padat Zirah &amp; Kilat.
              </li>
              <li>
                <strong>Gelombang 15 (Final Puncak) — Raja Termul Ketiga (Kaisar Final):</strong>{' '}
                Bos puncak 2.800 HP di <strong>jalur acak</strong> bersenjata{' '}
                <strong>Bom Lumpur 3 Jalur &amp; Hantaman Kaisar</strong>!
              </li>
            </ul>
          </div>

          <div className="bg-[#FFFDF8] border border-[#E5C158] rounded-2xl p-3">
            <div className="font-cozy font-bold text-sm text-[#8C6D3B] mb-1.5">
              3. Perhitungan Butiran Beras (🌾) vs Poin Skor (⭐)
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">🌾 Ambil 1 Butiran Beras</div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl font-bold">
                +25 Beras &amp; +15 ⭐ (Maks {MAX_SUN_POINTS_PER_WAVE}⭐/gel)
              </div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">🐸 Lincah / Kilat / Zirah / Sembur</div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl font-bold">
                +100+ / +160 / +190 / +220 ⭐
              </div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">🐸👑 Raja Termul (Gel 5 / 10 / 15)</div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl font-bold">
                +1.100 / +1.800 / +3.000 ⭐
              </div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">🌊 Selesai Tiap Gelombang</div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl font-bold">+150 × Gelombang ⭐</div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl">🏆 Bonus Menang Akhir</div>
              <div className="bg-[#F4EFE6] px-2.5 py-1.5 rounded-xl font-bold">+800 ⭐ + (Sisa 🌾 × 2)</div>
            </div>
          </div>
        </div>

        <div className="mt-2.5 pt-2 border-t border-[#D4C5B0] flex flex-col gap-2">
          <SmartLinkSponsorButton variant="help" id="help-modal-smartlink" ads={ads} />
          <button
            type="button"
            onClick={onClose}
            className="w-full btn-cozy font-cozy font-bold text-sm py-2 rounded-2xl cursor-pointer"
          >
            Mengerti, Lanjutkan!
          </button>
        </div>
      </div>
    </div>
  );
};

interface LeaderboardListProps {
  entries: LeaderboardEntry[];
  highlightName?: string;
  highlightUid?: string;
  emptyText?: string;
  maxItems?: number;
  showMedals?: boolean;
}

export const LeaderboardList: React.FC<LeaderboardListProps> = ({
  entries,
  highlightName = '',
  highlightUid = '',
  emptyText = 'Belum ada catatan skor Penjaga Kebun.',
  maxItems = 12,
  showMedals = true,
}) => {
  if (!entries.length) {
    return (
      <div className="text-center py-4 text-xs text-[#7D6B58] font-cozy">{emptyText}</div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      {entries.slice(0, maxItems).map((entry, idx) => {
        const rankIcon =
          showMedals && idx === 0
            ? '🥇'
            : showMedals && idx === 1
            ? '🥈'
            : showMedals && idx === 2
            ? '🥉'
            : `#${idx + 1}`;
        const isCurrent = entry.isCloud && highlightUid
          ? entry.id === highlightUid
          : Boolean(highlightName && entry.guardName.toLowerCase() === highlightName.toLowerCase());
        const wins = Math.max(0, Number(entry.gamesWon || 0));
        const played = Math.max(wins, Number(entry.gamesPlayed || 1));
        const losses =
          typeof entry.gamesLost === 'number'
            ? Math.max(0, Number(entry.gamesLost))
            : Math.max(0, played - wins);
        const deviceLabel = formatDeviceBadge(entry.deviceType);
        const timeLabel = formatLeaderboardTimeLabel(entry.updatedAt);

        return (
          <div
            key={entry.id || `${entry.guardName}-${idx}`}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
              isCurrent
                ? 'bg-[#FFFDF5] border-[#E5C158] shadow-sm'
                : 'bg-white/85 border-[#DFD2C0]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-cozy font-bold text-xs sm:text-sm w-6 text-center shrink-0">
                {rankIcon}
              </span>
              <div className="min-w-0">
                <div className="font-cozy font-bold text-xs sm:text-sm text-[#5C4D3C] flex flex-wrap items-center gap-1">
                  <span className="truncate max-w-[140px] sm:max-w-[180px]">{entry.guardName}</span>
                  {isCurrent && (
                    <span className="text-[9px] bg-[#E5C158]/25 text-[#8C6D3B] px-1.5 py-0.2 rounded-full">
                      Kamu
                    </span>
                  )}
                  {deviceLabel && (
                    <span className="text-[9px] font-bold bg-[#F4EFE6] border border-[#D4C5B0] text-[#6E5D4B] px-1.5 py-0.2 rounded-full whitespace-nowrap">
                      {deviceLabel}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[#7D6B58] leading-snug">
                  Main <strong>{played}x</strong> • Menang{' '}
                  <strong className="text-[#4F8546]">{wins}x</strong> • Kalah{' '}
                  <strong className="text-[#B84A42]">{losses}x</strong> •{' '}
                  <span className="whitespace-nowrap">
                    Gel. {entry.bestWave}/{MAX_WAVES}
                  </span>
                  {timeLabel && (
                    <span className="text-[#8C7A68] whitespace-nowrap"> • {timeLabel}</span>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-cozy font-bold text-xs sm:text-sm text-[#8C6D3B]">
                {Number(entry.bestScore || 0).toLocaleString('id-ID')} ⭐
              </div>
              {played > 1 && (
                <div className="text-[9px] text-[#8C7A68]">
                  Total {Number(entry.totalScore || 0).toLocaleString('id-ID')}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface LeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  globalEntries: LeaderboardEntry[];
  recentGlobalEntries?: LeaderboardEntry[];
  localEntries: LeaderboardEntry[];
  currentGuardName: string;
  highlightGuestId?: string;
  cloudError?: string;
  ads?: AdSettingsConfig;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  onClose,
  globalEntries,
  recentGlobalEntries = [],
  localEntries,
  currentGuardName,
  highlightGuestId = '',
  cloudError = '',
  ads = DEFAULT_RUNTIME_CONFIG.ads,
}) => {
  const [tab, setTab] = useState<'global' | 'local'>('global');
  const [globalSort, setGlobalSort] = useState<'top' | 'recent'>('top');

  if (!open) return null;

  const activeGlobalEntries =
    globalSort === 'recent'
      ? recentGlobalEntries.length > 0
        ? recentGlobalEntries
        : [...globalEntries].sort(
            (a, b) => (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0)
          )
      : globalEntries;

  return (
    <div
      className="fixed inset-0 z-40 bg-[#3A2A22]/65 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-modal-title"
    >
      <div className="w-full max-w-md mx-auto bg-[#F4EFE6] border-2 border-[#D4C5B0] rounded-3xl p-4 sm:p-5 shadow-2xl max-h-[88dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-[#D4C5B0] pb-2.5 mb-2.5">
          <h3 id="leaderboard-modal-title" className="font-cozy font-bold text-base sm:text-lg text-[#4A3F35]">
            🏆 Peringkat Penjaga Kebun
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup peringkat"
            className="w-8 h-8 rounded-full bg-[#EAE0D2] hover:bg-[#DFD2C0] font-bold text-[#5C4D3C] flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Info Cloud Global Otomatis (Tanpa Login) */}
        <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl px-3 py-2 mb-2.5 text-center">
          <div className="text-[11px] text-[#4F8546] font-cozy font-bold">
            🌍 Peringkat Global Cloud Aktif Otomatis
          </div>
          <div className="text-[10px] text-[#6E5D4B]">
            Cukup isi nama penjaga dan selesaikan ronde—skor otomatis tercatat tanpa perlu login!
          </div>
        </div>

        {cloudError && tab === 'global' && (
          <div className="bg-[#FCE8E6] border border-[#E6A29B] text-[#B84A42] rounded-xl px-3 py-1.5 mb-2 text-[10px] font-bold text-center">
            ⚠️ Sinkronisasi Cloud terganggu ({cloudError}). Cek koneksi atau tab Lokal.
          </div>
        )}

        {/* Tab Navigasi 2 Kolom */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <button
            type="button"
            onClick={() => setTab('global')}
            className={`font-cozy font-bold text-xs py-1.5 rounded-xl border transition cursor-pointer ${
              tab === 'global'
                ? 'bg-[#63945B] text-white border-[#4F7A48]'
                : 'bg-[#FFFDF8] text-[#5C4D3C] border-[#D4C5B0]'
            }`}
          >
            🌍 Global (Cloud)
          </button>
          <button
            type="button"
            onClick={() => setTab('local')}
            className={`font-cozy font-bold text-xs py-1.5 rounded-xl border transition cursor-pointer ${
              tab === 'local'
                ? 'bg-[#63945B] text-white border-[#4F7A48]'
                : 'bg-[#FFFDF8] text-[#5C4D3C] border-[#D4C5B0]'
            }`}
          >
            📱 Lokal Perangkat
          </button>
        </div>

        {tab === 'global' && (
          <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
            <span className="text-[10px] font-bold text-[#7D6B58]">
              {activeGlobalEntries.length} pemain ditampilkan
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                id="leaderboard-sort-top"
                onClick={() => setGlobalSort('top')}
                className={`text-[10px] font-cozy font-bold px-2 py-0.5 rounded-lg border cursor-pointer ${
                  globalSort === 'top'
                    ? 'bg-[#E5C158]/30 border-[#C99B32] text-[#6E5219]'
                    : 'bg-[#FFFDF8] border-[#D4C5B0] text-[#7D6B58]'
                }`}
              >
                Skor Terbaik
              </button>
              <button
                type="button"
                id="leaderboard-sort-recent"
                onClick={() => setGlobalSort('recent')}
                className={`text-[10px] font-cozy font-bold px-2 py-0.5 rounded-lg border cursor-pointer ${
                  globalSort === 'recent'
                    ? 'bg-[#E5C158]/30 border-[#C99B32] text-[#6E5219]'
                    : 'bg-[#FFFDF8] border-[#D4C5B0] text-[#7D6B58]'
                }`}
              >
                Terbaru
              </button>
            </div>
          </div>
        )}

        <div className="overflow-y-auto cozy-scroll flex-1 pr-1">
          {tab === 'global' ? (
            <LeaderboardList
              entries={activeGlobalEntries}
              highlightUid={highlightGuestId}
              highlightName={currentGuardName}
              emptyText="Peringkat global masih kosong (mulai dari 0). Jadilah Penjaga Kebun pertama yang mencetak skor!"
              maxItems={50}
              showMedals={globalSort === 'top'}
            />
          ) : (
            <LeaderboardList
              entries={localEntries}
              highlightName={currentGuardName}
              emptyText="Belum ada catatan skor di perangkat ini."
              maxItems={50}
            />
          )}
        </div>

        <div className="mt-2.5 pt-2 border-t border-[#D4C5B0] flex flex-col gap-2">
          <SmartLinkSponsorButton variant="leaderboard" id="leaderboard-modal-smartlink" ads={ads} />
          <button
            type="button"
            onClick={onClose}
            className="w-full btn-cozy font-cozy font-bold text-sm py-2 rounded-2xl cursor-pointer"
          >
            Tutup Peringkat
          </button>
        </div>
      </div>
    </div>
  );
};

interface EndGameConfirmModalProps {
  open: boolean;
  guardName: string;
  wave: number;
  maxWaves: number;
  score: number;
  onCancel: () => void;
  onConfirmEnd: () => void;
  ads?: AdSettingsConfig;
}

export const EndGameConfirmModal: React.FC<EndGameConfirmModalProps> = ({
  open,
  guardName,
  wave,
  maxWaves,
  score,
  onCancel,
  onConfirmEnd,
  ads = DEFAULT_RUNTIME_CONFIG.ads,
}) => {
  if (!open) return null;

  return (
    <div
      id="endgame-confirm-modal"
      className="fixed inset-0 z-50 bg-[#3A2A22]/70 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="endgame-confirm-title"
    >
      <div className="w-full max-w-sm mx-auto bg-[#F4EFE6] border-2 border-[#D4C5B0] rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col gap-3 text-center">
        <div className="flex items-center justify-between border-b border-[#D4C5B0] pb-2">
          <h3 id="endgame-confirm-title" className="font-cozy font-bold text-base text-[#4A3F35]">
            🏁 Akhiri Permainan?
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup konfirmasi akhiri game"
            className="w-7 h-7 rounded-full bg-[#EAE0D2] hover:bg-[#DFD2C0] font-bold text-[#5C4D3C] flex items-center justify-center cursor-pointer text-xs"
          >
            ✕
          </button>
        </div>

        <p className="text-xs sm:text-[13px] text-[#5C4D3C] leading-relaxed">
          Apakah Penjaga <strong>{guardName || 'Kebun'}</strong> yakin ingin mengakhiri pertahanan
          kebun sekarang?
        </p>

        <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl px-3 py-2 text-[11px] text-[#6E5D4B]">
          Progres <strong>Gelombang {wave}/{maxWaves}</strong> &amp; skor{' '}
          <strong className="text-[#8C6D3B]">{score.toLocaleString('id-ID')} ⭐</strong> akan
          langsung dicatat ke hasil akhir dan papan peringkat.
        </div>

        <SmartLinkSponsorButton variant="dialog" id="endgame-confirm-smartlink" ads={ads} />

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            id="cancel-endgame-btn"
            onClick={onCancel}
            className="btn-cozy font-cozy font-bold text-xs sm:text-sm py-2.5 px-3 rounded-2xl cursor-pointer"
          >
            ▶️ Lanjut Main
          </button>
          <button
            type="button"
            id="confirm-endgame-btn"
            onClick={onConfirmEnd}
            className="bg-[#FCE8E6] hover:bg-[#B84A42] hover:text-white border-2 border-[#E6A29B] text-[#B84A42] font-cozy font-bold text-xs sm:text-sm py-2.5 px-3 rounded-2xl transition cursor-pointer"
          >
            🏁 Ya, Akhiri
          </button>
        </div>
      </div>
    </div>
  );
};
