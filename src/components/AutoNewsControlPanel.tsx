import React, { useCallback, useEffect, useState } from 'react';
import { saveArticleToCloud } from '../firebase';
import {
  formatArticleDateIndo,
  type ArticleStatus,
} from '../game/articles';
import {
  AUTO_NEWS_WIB_SLOTS,
  formatWibDateTime,
  type AutoNewsArticleRecord,
  type AutoNewsConfig,
  type AutoNewsRunLog,
  type TrustedRssSource,
} from '../game/autoNews';
import { getNewsTopicLabel } from '../game/portalLayout';

interface AutoNewsAdminState {
  config: AutoNewsConfig;
  todayCount: number;
  lastRunAtMs: number;
  isRunning: boolean;
  geminiConfigured: boolean;
  cronSecretConfigured: boolean;
  schedule: {
    dueNow: boolean;
    slots: ReadonlyArray<string>;
    nextSlotLabel: string;
    reason: string;
  };
  articles: AutoNewsArticleRecord[];
  logs: AutoNewsRunLog[];
  sources: TrustedRssSource[];
}

interface AutoNewsControlPanelProps {
  authToken: string;
  isOwnerGoogleConnected: boolean;
  onArticlesSynced: () => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export const AutoNewsControlPanel: React.FC<AutoNewsControlPanelProps> = ({
  authToken,
  isOwnerGoogleConnected,
  onArticlesSynced,
  onToast,
}) => {
  const [state, setState] = useState<AutoNewsAdminState | null>(null);
  const [loading, setLoading] = useState(false);
  const [runningNow, setRunningNow] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [syncingSlug, setSyncingSlug] = useState<string>('');
  const [showLogs, setShowLogs] = useState(false);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    }),
    [authToken]
  );

  const fetchState = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/admin/auto-news/state', {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store',
      });
      if (!resp.ok) throw new Error('Gagal memuat status auto-update.');
      const data = (await resp.json()) as AutoNewsAdminState;
      setState(data);
    } catch {
      onToast('err', 'Gagal memuat status Auto-Update Redaksi.');
    } finally {
      setLoading(false);
    }
  }, [authToken, onToast]);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const handleUpdateConfig = async (patch: Partial<AutoNewsConfig>) => {
    if (!state || !authToken) return;
    setSavingConfig(true);
    try {
      const resp = await fetch('/api/admin/auto-news/config', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ config: { ...state.config, ...patch } }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        state?: AutoNewsAdminState;
      };
      if (!resp.ok || !data.state) {
        throw new Error(data.error || 'Gagal menyimpan pengaturan.');
      }
      setState(data.state);
      onToast('ok', 'Pengaturan auto-update berita tersimpan.');
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRunNow = async () => {
    if (!authToken) return;
    setRunningNow(true);
    try {
      const resp = await fetch('/api/admin/auto-news/run-now', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        status?: string;
        message?: string;
        error?: string;
        state?: AutoNewsAdminState;
      };
      if (data.state) setState(data.state);
      if (!resp.ok || !data.ok) {
        onToast('err', data.message || data.error || 'Belum bisa menarik berita baru.');
      } else {
        onToast(
          data.status === 'skipped' ? 'ok' : 'ok',
          data.message || 'Auto-update selesai dijalankan.'
        );
      }
    } catch {
      onToast('err', 'Gagal menghubungi layanan auto-update berita.');
    } finally {
      setRunningNow(false);
    }
  };

  const handleToggleAutoStatus = async (art: AutoNewsArticleRecord) => {
    const nextStatus: ArticleStatus = art.status === 'published' ? 'draft' : 'published';
    try {
      const resp = await fetch(`/api/admin/auto-news/${encodeURIComponent(art.slug)}/status`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        state?: AutoNewsAdminState;
      };
      if (!resp.ok || !data.state) throw new Error(data.error || 'Gagal mengubah status.');
      setState(data.state);
      onToast(
        'ok',
        nextStatus === 'published'
          ? `"${art.title}" kini tayang di portal.`
          : `"${art.title}" dipindah ke draft.`
      );
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Gagal mengubah status artikel.');
    }
  };

  const handleDeleteAuto = async (slug: string, title: string) => {
    try {
      const resp = await fetch(`/api/admin/auto-news/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        state?: AutoNewsAdminState;
      };
      if (!resp.ok || !data.state) throw new Error(data.error || 'Gagal menghapus artikel.');
      setState(data.state);
      onToast('ok', `Artikel otomatis "${title}" dihapus.`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Gagal menghapus artikel.');
    }
  };

  const handleSyncToFirestore = async (art: AutoNewsArticleRecord) => {
    if (!isOwnerGoogleConnected) {
      onToast('err', 'Hubungkan Google Admin terlebih dahulu untuk menyimpan permanen ke Cloud.');
      return;
    }
    setSyncingSlug(art.slug);
    try {
      await saveArticleToCloud({
        slug: art.slug,
        title: art.title,
        summary: art.summary,
        body: art.body,
        category: art.category,
        status: art.status,
        coverImageUrl: art.coverImageUrl,
        sourceName: art.sourceName || '',
        sourceUrl: art.sourceUrl || '',
        isEditing: false,
      });
      const resp = await fetch(`/api/admin/auto-news/${encodeURIComponent(art.slug)}/mark-synced`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await resp.json()) as { state?: AutoNewsAdminState };
      if (data.state) setState(data.state);
      await onArticlesSynced();
      onToast('ok', `"${art.title}" berhasil disimpan permanen ke Cloud Firestore!`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Gagal sinkron ke Cloud Firestore.');
    } finally {
      setSyncingSlug('');
    }
  };

  const slots = state
    ? AUTO_NEWS_WIB_SLOTS[state.config.dailyTarget] || AUTO_NEWS_WIB_SLOTS[4]
    : AUTO_NEWS_WIB_SLOTS[4];

  return (
    <div className="bg-[#FFFDF8] border-2 border-[#C7D8C2] rounded-3xl p-4 flex flex-col gap-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-cozy font-bold text-sm sm:text-base text-[#1E4126]">
            ⚡ Auto-Update Berita Redaksi (Anti-Spam &amp; Rewrite Otomatis)
          </h3>
          <p className="text-[11px] text-[#4E634D] leading-relaxed mt-0.5 max-w-2xl">
            Menarik berita pemerintah &amp; oposisi dari sumber nasional besar (&gt;10 tahun:
            ANTARA, detikcom, CNN Indonesia, Tempo, Republika, VIVA), menulis ulang 100% agar bebas{' '}
            <em>duplicate content</em>, dan membatasi kuota harian agar aman dari deteksi spam
            Google &amp; Bing.
          </p>
        </div>
        <button
          type="button"
          disabled={runningNow || loading || !state}
          onClick={() => void handleRunNow()}
          className="btn-cozy font-cozy font-bold text-xs px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {runningNow ? '⏳ Menarik & Menulis Ulang...' : '▶ Ambil & Tulis 1 Berita Sekarang'}
        </button>
      </div>

      {loading && !state ? (
        <div className="text-xs text-[#6E5D4B] py-3">Memuat pengaturan auto-update...</div>
      ) : state ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <label className="bg-[#F4F8F3] border border-[#D4E2D0] rounded-2xl p-3 flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <div className="text-[11px] font-bold text-[#1E4126]">Status Auto-Update</div>
                <div className="text-[10px] text-[#556B54]">
                  {state.config.enabled ? 'Aktif terjadwal WIB' : 'Nonaktif sementara'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={state.config.enabled}
                disabled={savingConfig}
                onChange={(e) => void handleUpdateConfig({ enabled: e.target.checked })}
                className="w-4 h-4 accent-[#2F6A28] cursor-pointer"
              />
            </label>

            <label className="bg-[#F4F8F3] border border-[#D4E2D0] rounded-2xl p-3 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-[#1E4126]">
                Target Harian (Aman SEO)
              </span>
              <select
                value={state.config.dailyTarget}
                disabled={savingConfig}
                onChange={(e) =>
                  void handleUpdateConfig({ dailyTarget: Number(e.target.value) })
                }
                className="bg-white border border-[#C7D8C2] rounded-lg px-2 py-1 text-xs font-bold text-[#1E4126]"
              >
                <option value={2}>2 artikel/hari (Sangat aman)</option>
                <option value={3}>3 artikel/hari (Stabil)</option>
                <option value={4}>4 artikel/hari (Rekomendasi)</option>
                <option value={5}>5 artikel/hari (Aktif)</option>
                <option value={6}>6 artikel/hari (Batas maksimal)</option>
              </select>
            </label>

            <label className="bg-[#F4F8F3] border border-[#D4E2D0] rounded-2xl p-3 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-[#1E4126]">Mode Penayangan</span>
              <select
                value={state.config.publishMode}
                disabled={savingConfig}
                onChange={(e) =>
                  void handleUpdateConfig({
                    publishMode: e.target.value === 'draft' ? 'draft' : 'published',
                  })
                }
                className="bg-white border border-[#C7D8C2] rounded-lg px-2 py-1 text-xs font-bold text-[#1E4126]"
              >
                <option value="published">Langsung Tayang</option>
                <option value="draft">Simpan Draft (Cek dulu)</option>
              </select>
            </label>

            <div className="bg-[#F4F8F3] border border-[#D4E2D0] rounded-2xl p-3 flex flex-col justify-center">
              <div className="text-[11px] font-bold text-[#1E4126]">
                Hari Ini: {state.todayCount}/{state.config.dailyTarget} artikel
              </div>
              <div className="text-[10px] text-[#556B54] mt-0.5 truncate">
                Berikutnya: {state.schedule.nextSlotLabel}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F7F3EA] border border-[#E2D5C2] rounded-xl px-3 py-2 text-[11px] text-[#5C4D3C]">
            <div>
              <strong>Jadwal WIB:</strong> {slots.join(' · ')} WIB ·{' '}
              <strong>Update terakhir:</strong> {formatWibDateTime(state.lastRunAtMs)}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-[#4E634D]">
                {state.geminiConfigured ? 'Mesin rewrite aktif' : 'Mesin rewrite belum siap'}
              </span>
              <button
                type="button"
                onClick={() => setShowLogs((prev) => !prev)}
                className="text-[10px] font-bold text-[#1D4E7A] hover:underline cursor-pointer"
              >
                {showLogs ? 'Tutup Log' : `Lihat Log (${state.logs.length})`}
              </button>
            </div>
          </div>

          <div className="text-[10px] text-[#6E5D4B] leading-relaxed bg-[#FAF7F1] border border-[#E5DAC8] rounded-xl px-3 py-2">
            <strong>Pemicu Cloud Scheduler / Cron (opsional untuk hosting scale-to-zero):</strong>{' '}
            Kirim <code>POST /api/cron/auto-news</code> dengan header{' '}
            <code>x-cron-secret</code> sesuai secret <code>AUTO_NEWS_CRON_SECRET</code> di
            Settings. Saat ini status secret:{' '}
            <strong>{state.cronSecretConfigured ? 'Sudah aktif' : 'Belum diisi (penjadwal internal tetap jalan)'}</strong>.
          </div>

          {showLogs && state.logs.length > 0 && (
            <div className="bg-[#FAF7F1] border border-[#E5DAC8] rounded-2xl p-2.5 flex flex-col gap-1.5 max-h-44 overflow-y-auto cozy-scroll">
              {state.logs.map((log) => (
                <div
                  key={log.id}
                  className="text-[10px] flex items-start justify-between gap-2 border-b border-[#ECE3D4] last:border-b-0 pb-1"
                >
                  <span
                    className={`font-bold shrink-0 ${
                      log.status === 'published' || log.status === 'draft'
                        ? 'text-[#246A34]'
                        : log.status === 'error'
                        ? 'text-[#B84A42]'
                        : 'text-[#7A5C28]'
                    }`}
                  >
                    [{log.status.toUpperCase()}]
                  </span>
                  <span className="flex-1 text-[#4A3F35]">{log.message}</span>
                  <span className="text-[#8C7A68] shrink-0">{formatWibDateTime(log.atMs)}</span>
                </div>
              ))}
            </div>
          )}

          {state.articles.length > 0 && (
            <div className="flex flex-col gap-2 pt-1 border-t border-[#E2E8DF]">
              <div className="text-[11px] font-cozy font-bold text-[#1E4126]">
                Hasil Auto-Update ({state.articles.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {state.articles.slice(0, 8).map((art) => (
                  <div
                    key={art.slug}
                    className="bg-[#F9FBF8] border border-[#D4E2D0] rounded-2xl p-2.5 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          art.status === 'published'
                            ? 'bg-[#E5F2DF] text-[#2F6A28]'
                            : 'bg-[#EDE6DA] text-[#7D6B58]'
                        }`}
                      >
                        {art.status === 'published' ? 'TAYANG' : 'DRAFT'}
                      </span>
                      <span className="text-[#1D4E7A]">{getNewsTopicLabel(art.autoTopic)}</span>
                      <span className="text-[#7D6B58]">· {art.sourceName}</span>
                      <span className="text-[#8C7A68]">
                        · {formatArticleDateIndo(art.publishedAtMs)}
                      </span>
                      {art.syncedToFirestore && (
                        <span className="text-[#2F6A28]">· Tersimpan di Cloud</span>
                      )}
                    </div>
                    <div className="font-cozy font-bold text-xs text-[#2B332A] leading-snug line-clamp-2">
                      {art.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E2E8DF]">
                      <button
                        type="button"
                        onClick={() => void handleToggleAutoStatus(art)}
                        className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white border border-[#C7D8C2] text-[#2F6A28] hover:bg-[#E5F2DF] cursor-pointer"
                      >
                        {art.status === 'published' ? 'Ke Draft' : 'Terbitkan'}
                      </button>
                      {!art.syncedToFirestore && (
                        <button
                          type="button"
                          disabled={syncingSlug === art.slug || !isOwnerGoogleConnected}
                          onClick={() => void handleSyncToFirestore(art)}
                          className="text-[10px] font-bold px-2 py-1 rounded-lg bg-[#FFF8E6] border border-[#E5C158] text-[#7A5C28] hover:bg-[#FFF0C7] disabled:opacity-50 cursor-pointer"
                        >
                          {syncingSlug === art.slug ? 'Menyimpan...' : 'Simpan ke Cloud'}
                        </button>
                      )}
                      {art.status === 'published' && (
                        <a
                          href={`/berita/${encodeURIComponent(art.slug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white border border-[#C7D8C2] text-[#1D4E7A] hover:underline no-underline"
                        >
                          Lihat ↗
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteAuto(art.slug, art.title)}
                        className="text-[10px] font-bold px-2 py-1 rounded-lg text-[#B84A42] hover:bg-[#FCE8E6] ml-auto cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
