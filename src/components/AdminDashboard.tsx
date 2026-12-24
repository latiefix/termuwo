import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CLOUD_LEADERBOARD_COLLECTION,
  deleteCloudLeaderboardEntry,
  fetchCloudAnalyticsSessions,
  saveAppConfigToFirestore,
  signInAdminWithGoogle,
  signOutAdminGoogle,
  subscribeAdminAuth,
  wipeAllCloudAnalyticsSessions,
  wipeAllCloudScores,
} from '../firebase';
import {
  aggregateAnalyticsSessions,
  formatDurationIndo,
  getJakartaDateKey,
  mergeAnalyticsSessionLists,
  shiftDateKey,
  type AnalyticsRangePreset,
  type AnalyticsSessionRecord,
} from '../game/analytics';
import {
  DEFAULT_FORBIDDEN_NAMES,
  DEFAULT_POP_UNDER_SRC,
  DEFAULT_RUNTIME_CONFIG,
  sanitizeClarityId,
  sanitizeCloudflareToken,
  sanitizeGa4Id,
  sanitizeGtmId,
  sanitizeMetaPixelId,
  sanitizeRuntimeConfig,
  sanitizeVerificationToken,
  type AppRuntimeConfig,
} from '../game/config';
import { formatDeviceBadge, formatLeaderboardTimeLabel } from '../game/rules';
import { clearAllLocalScores, removeLocalLeaderboardEntry } from '../game/storage';
import { EditorialBannerAd } from './AdSlots';
import { AdminNewsTab } from './AdminNewsTab';
import type { LeaderboardEntry } from '../game/types';

type AdminTab =
  | 'analytics'
  | 'news'
  | 'tracking'
  | 'overview'
  | 'moderation'
  | 'ads'
  | 'branding'
  | 'gameplay'
  | 'security';

interface AdminStatusPayload {
  needsSetup: boolean;
  hasEnvPassword: boolean;
  hasCustomCredential: boolean;
  usernameHint: string;
  ownerGoogleEmail: string;
}

interface AdminDashboardProps {
  runtimeConfig: AppRuntimeConfig;
  globalEntries: LeaderboardEntry[];
  allCloudEntries?: LeaderboardEntry[];
  recentCloudEntries?: LeaderboardEntry[];
  localEntries: LeaderboardEntry[];
  onConfigApplied: (next: AppRuntimeConfig) => void;
  onLocalLeaderboardUpdated: (next: LeaderboardEntry[]) => void;
  onBackToGame: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  runtimeConfig,
  globalEntries,
  allCloudEntries = [],
  recentCloudEntries = [],
  localEntries,
  onConfigApplied,
  onLocalLeaderboardUpdated,
  onBackToGame,
}) => {
  // Token admin disimpan HANYA di state memori React (tidak pernah di localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string>('');
  const [adminUsername, setAdminUsername] = useState<string>('latiefix');

  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [adminStatus, setAdminStatus] = useState<AdminStatusPayload>({
    needsSetup: false,
    hasEnvPassword: false,
    hasCustomCredential: false,
    usernameHint: 'latiefix',
    ownerGoogleEmail: 'latiefix@gmail.com',
  });

  // Form Login / Setup / Reset Password sebelum masuk
  const [loginUsername, setLoginUsername] = useState<string>('latiefix');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState<string>('');
  const [showResetOnLogin, setShowResetOnLogin] = useState<boolean>(false);
  const [resetMode, setResetMode] = useState<'google' | 'current'>('google');
  const [resetCurrentPwd, setResetCurrentPwd] = useState<string>('');
  const [resetNewPwd, setResetNewPwd] = useState<string>('');
  const [resetConfirmPwd, setResetConfirmPwd] = useState<string>('');

  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');
  const [authSuccess, setAuthSuccess] = useState<string>('');

  // Tab & Draft Config
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [draftConfig, setDraftConfig] = useState<AppRuntimeConfig>(runtimeConfig);
  const [newForbiddenName, setNewForbiddenName] = useState<string>('');
  const [confirmWipeAll, setConfirmWipeAll] = useState<boolean>(false);
  const [confirmResetAnalytics, setConfirmResetAnalytics] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Statistik Pengunjung & Gameplay Nyata
  const [analyticsSessions, setAnalyticsSessions] = useState<AnalyticsSessionRecord[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);
  const [analyticsError, setAnalyticsError] = useState<string>('');
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRangePreset>('today');
  const [customFromDate, setCustomFromDate] = useState<string>(() => getJakartaDateKey());
  const [customToDate, setCustomToDate] = useState<string>(() => getJakartaDateKey());

  // Firebase Auth Pemilik untuk hapus fisik dokumen Firestore lintas perangkat
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [scoreSortMode, setScoreSortMode] = useState<'top' | 'recent' | 'hidden'>('top');
  const isOwnerGoogleConnected = Boolean(
    googleUser && googleUser.email === 'latiefix@gmail.com' && googleUser.emailVerified
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.route = 'admin';
    document.body.dataset.route = 'admin';
    return () => {
      delete document.documentElement.dataset.route;
      delete document.body.dataset.route;
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeAdminAuth((user) => setGoogleUser(user));
    return () => unsub();
  }, []);

  useEffect(() => {
    setDraftConfig(runtimeConfig);
  }, [runtimeConfig]);

  const fetchStatus = async () => {
    setStatusLoading(true);
    try {
      const resp = await fetch('/api/admin/status', { cache: 'no-store' });
      if (resp.ok) {
        const data = (await resp.json()) as AdminStatusPayload;
        setAdminStatus(data);
        setLoginUsername(data.usernameHint || 'latiefix');
      }
    } catch {
      // Abaikan jika offline
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    void fetchStatus();
  }, []);

  const loadAdminAnalytics = async (tokenOverride?: string) => {
    const token = tokenOverride || authToken;
    if (!token) return;
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      let backendSessions: AnalyticsSessionRecord[] = [];
      const resp = await fetch('/api/admin/analytics', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (resp.ok) {
        const data = (await resp.json()) as { sessions?: AnalyticsSessionRecord[] };
        if (Array.isArray(data.sessions)) {
          backendSessions = data.sessions;
        }
      } else if (resp.status === 401) {
        setAuthToken('');
        return;
      }

      let cloudSessions: AnalyticsSessionRecord[] = [];
      if (isOwnerGoogleConnected) {
        try {
          cloudSessions = await fetchCloudAnalyticsSessions(1500);
        } catch {
          setAnalyticsError('Data Cloud analitik gagal dimuat; menampilkan data server lokal.');
        }
      }

      const merged = mergeAnalyticsSessionLists(backendSessions, cloudSessions);
      setAnalyticsSessions(merged);

      // Sinkronkan hanya angka agregat (tanpa PII/ID sesi) agar statistik footer akurat termasuk data hari kemarin
      const todayKey = getJakartaDateKey();
      const yesterdayKey = shiftDateKey(todayKey, -1);
      const uniqueToday = new Set<string>();
      const uniqueYesterday = new Set<string>();
      const uniqueAll = new Set<string>();
      for (const s of merged) {
        if (!s?.sessionId) continue;
        uniqueAll.add(s.sessionId);
        if (s.dateKey === todayKey) uniqueToday.add(s.sessionId);
        else if (s.dateKey === yesterdayKey) uniqueYesterday.add(s.sessionId);
      }
      void fetch('/api/admin/stats/sync-baseline', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dateKey: todayKey,
          todayVisitors: uniqueToday.size,
          yesterdayVisitors: uniqueYesterday.size,
          totalVisitors: uniqueAll.size,
        }),
      }).catch(() => {
        // Abaikan jika sinkronisasi statistik publik sedang gagal
      });
    } catch {
      setAnalyticsError('Gagal memuat data statistik dari server.');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (!authToken) return;
    void loadAdminAnalytics();
  }, [authToken, googleUser?.email, googleUser?.emailVerified]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToastMsg({ type, text });
    window.setTimeout(() => {
      setToastMsg((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleSetupFirstTime = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (loginPassword.length < 6) {
      setAuthError('Password minimal 6 karakter.');
      return;
    }
    if (loginPassword !== setupConfirmPassword) {
      setAuthError('Konfirmasi password belum cocok.');
      return;
    }
    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        token?: string;
        username?: string;
        config?: AppRuntimeConfig;
      };
      if (!resp.ok || !data.token) {
        setAuthError(data.error || 'Gagal mengaktifkan akun admin.');
        return;
      }
      setAuthToken(data.token);
      setAdminUsername(data.username || loginUsername.trim());
      setLoginPassword('');
      setSetupConfirmPassword('');
      if (data.config) {
        const clean = sanitizeRuntimeConfig(data.config, DEFAULT_RUNTIME_CONFIG);
        setDraftConfig(clean);
        onConfigApplied(clean);
      }
      await fetchStatus();
    } catch {
      setAuthError('Koneksi ke server backend terganggu.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        token?: string;
        username?: string;
        config?: AppRuntimeConfig;
      };
      if (!resp.ok || !data.token) {
        setAuthError(data.error || 'Login gagal. Periksa username & password.');
        return;
      }
      setAuthToken(data.token);
      setAdminUsername(data.username || loginUsername.trim());
      setLoginPassword('');
      if (data.config) {
        const clean = sanitizeRuntimeConfig(data.config, DEFAULT_RUNTIME_CONFIG);
        setDraftConfig(clean);
        onConfigApplied(clean);
      }
    } catch {
      setAuthError('Tidak dapat terhubung ke server backend.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPasswordWithGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (resetNewPwd.length < 6) {
      setAuthError('Password baru minimal 6 karakter.');
      return;
    }
    if (resetNewPwd !== resetConfirmPwd) {
      setAuthError('Konfirmasi password baru belum cocok.');
      return;
    }
    setAuthBusy(true);
    try {
      const { idToken } = await signInAdminWithGoogle();
      const resp = await fetch('/api/admin/reset-password-google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken,
          username: loginUsername.trim() || 'latiefix',
          newPassword: resetNewPwd,
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        token?: string;
        username?: string;
        message?: string;
      };
      if (!resp.ok || !data.token) {
        setAuthError(data.error || 'Reset password gagal.');
        return;
      }
      setAuthToken(data.token);
      setAdminUsername(data.username || 'latiefix');
      setResetNewPwd('');
      setResetConfirmPwd('');
      setShowResetOnLogin(false);
      await fetchStatus();
      showToast('ok', data.message || 'Password admin berhasil direset!');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Verifikasi Google dibatalkan atau gagal.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPasswordWithCurrent = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (resetNewPwd.length < 6) {
      setAuthError('Password baru minimal 6 karakter.');
      return;
    }
    if (resetNewPwd !== resetConfirmPwd) {
      setAuthError('Konfirmasi password baru belum cocok.');
      return;
    }
    setAuthBusy(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const resp = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username: loginUsername.trim() || adminUsername,
          currentPassword: resetCurrentPwd,
          newPassword: resetNewPwd,
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        token?: string;
        username?: string;
        message?: string;
      };
      if (!resp.ok || !data.token) {
        setAuthError(data.error || 'Gagal mengganti password.');
        return;
      }
      setAuthToken(data.token);
      setAdminUsername(data.username || adminUsername);
      setResetCurrentPwd('');
      setResetNewPwd('');
      setResetConfirmPwd('');
      setShowResetOnLogin(false);
      await fetchStatus();
      setAuthSuccess(data.message || 'Password baru berhasil disimpan!');
      showToast('ok', data.message || 'Password admin diperbarui!');
    } catch {
      setAuthError('Koneksi ke server backend gagal.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // Abaikan
    }
    setAuthToken('');
    setLoginPassword('');
  };

  const handleSaveConfig = async (overrideConfig?: AppRuntimeConfig) => {
    if (!authToken) return;
    const payload = sanitizeRuntimeConfig(overrideConfig ?? draftConfig, DEFAULT_RUNTIME_CONFIG);
    setBusyAction(true);
    try {
      const resp = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ config: payload }),
      });
      const data = (await resp.json()) as { error?: string; config?: AppRuntimeConfig };
      if (!resp.ok || !data.config) {
        if (resp.status === 401) setAuthToken('');
        showToast('err', data.error || 'Gagal menyimpan konfigurasi.');
        return;
      }
      const nextCfg = sanitizeRuntimeConfig(data.config, DEFAULT_RUNTIME_CONFIG);
      setDraftConfig(nextCfg);
      onConfigApplied(nextCfg);

      if (isOwnerGoogleConnected) {
        try {
          await saveAppConfigToFirestore(nextCfg);
          showToast('ok', 'Pengaturan tersimpan di Backend & sinkron ke Cloud Firestore!');
        } catch {
          showToast('ok', 'Pengaturan tersimpan di Backend server.');
        }
      } else {
        showToast('ok', 'Pengaturan berhasil disimpan & diterapkan ke game!');
      }
    } catch {
      showToast('err', 'Gagal terhubung ke server backend.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetAllScores = async () => {
    if (!authToken) return;
    setBusyAction(true);
    try {
      const resp = await fetch('/api/admin/reset-scores', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await resp.json()) as { error?: string; config?: AppRuntimeConfig };
      if (!resp.ok || !data.config) {
        if (resp.status === 401) setAuthToken('');
        showToast('err', data.error || 'Gagal mereset skor.');
        return;
      }
      clearAllLocalScores();
      onLocalLeaderboardUpdated([]);
      const nextCfg = sanitizeRuntimeConfig(data.config, DEFAULT_RUNTIME_CONFIG);
      setDraftConfig(nextCfg);
      onConfigApplied(nextCfg);

      let deletedCloud = 0;
      if (isOwnerGoogleConnected) {
        try {
          deletedCloud = await wipeAllCloudScores();
          await saveAppConfigToFirestore(nextCfg);
        } catch {
          // Tetap aman karena epoch reset sudah menonaktifkan seluruh skor lama
        }
      }
      setConfirmWipeAll(false);
      showToast(
        'ok',
        deletedCloud > 0
          ? `Reset total selesai! ${deletedCloud} dokumen Cloud & seluruh skor lokal dihapus dari 0.`
          : 'Reset total selesai! Semua peringkat global & lokal dimulai ulang dari 0.'
      );
    } catch {
      showToast('err', 'Gagal melakukan reset skor.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetAnalytics = async () => {
    if (!authToken) return;
    setBusyAction(true);
    try {
      const resp = await fetch('/api/admin/analytics/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!resp.ok) {
        if (resp.status === 401) setAuthToken('');
        showToast('err', 'Gagal mereset statistik pengunjung.');
        return;
      }
      if (isOwnerGoogleConnected) {
        await wipeAllCloudAnalyticsSessions().catch(() => 0);
      }
      setAnalyticsSessions([]);
      setConfirmResetAnalytics(false);
      showToast('ok', 'Data statistik pengunjung berhasil direset dari nol.');
    } catch {
      showToast('err', 'Gagal terhubung ke backend untuk reset statistik.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteSingleScore = async (entry: LeaderboardEntry) => {
    if (!authToken) return;
    setBusyAction(true);
    try {
      const resp = await fetch('/api/admin/hide-score', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ docId: entry.id }),
      });
      const data = (await resp.json()) as { error?: string; config?: AppRuntimeConfig };
      if (resp.ok && data.config) {
        const nextCfg = sanitizeRuntimeConfig(data.config, DEFAULT_RUNTIME_CONFIG);
        setDraftConfig(nextCfg);
        onConfigApplied(nextCfg);
        if (isOwnerGoogleConnected) {
          await saveAppConfigToFirestore(nextCfg).catch(() => {});
        }
      }

      if (entry.isCloud && isOwnerGoogleConnected) {
        await deleteCloudLeaderboardEntry(entry.id, CLOUD_LEADERBOARD_COLLECTION).catch(() => {});
      }

      const nextLocal = removeLocalLeaderboardEntry(entry.id || entry.guardName);
      onLocalLeaderboardUpdated(nextLocal);
      showToast('ok', `Skor "${entry.guardName}" dihapus dari daftar peringkat.`);
    } catch {
      showToast('err', 'Gagal menghapus skor pemain.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleUnhideScore = async (docId: string, label?: string) => {
    if (!authToken || !docId) return;
    setBusyAction(true);
    try {
      const resp = await fetch('/api/admin/unhide-score', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ docId }),
      });
      const data = (await resp.json()) as { error?: string; config?: AppRuntimeConfig };
      if (!resp.ok || !data.config) {
        if (resp.status === 401) setAuthToken('');
        showToast('err', data.error || 'Gagal menampilkan kembali skor.');
        return;
      }
      const nextCfg = sanitizeRuntimeConfig(data.config, DEFAULT_RUNTIME_CONFIG);
      setDraftConfig(nextCfg);
      onConfigApplied(nextCfg);
      if (isOwnerGoogleConnected) {
        await saveAppConfigToFirestore(nextCfg).catch(() => {});
      }
      showToast('ok', `Skor "${label || docId}" kembali ditampilkan di papan peringkat.`);
    } catch {
      showToast('err', 'Gagal menampilkan kembali skor pemain.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleConnectGoogleAdmin = async () => {
    setBusyAction(true);
    try {
      const { user } = await signInAdminWithGoogle();
      if (user.email !== 'latiefix@gmail.com') {
        await signOutAdminGoogle();
        showToast('err', 'Akun Google harus menggunakan email pemilik latiefix@gmail.com.');
        return;
      }
      await saveAppConfigToFirestore(draftConfig).catch(() => {});
      showToast('ok', `Akun Cloud Admin (${user.email}) terhubung & siap sinkron penuh!`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Gagal menghubungkan Google Admin.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddForbiddenName = () => {
    const clean = newForbiddenName
      .replace(/[\u0000-\u001F\u007F<>]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 32);
    if (clean.length < 2) {
      showToast('err', 'Minimal 2 karakter untuk nama yang dilarang.');
      return;
    }
    if (draftConfig.forbiddenNames.includes(clean)) {
      setNewForbiddenName('');
      return;
    }
    const next = {
      ...draftConfig,
      forbiddenNames: [...draftConfig.forbiddenNames, clean],
    };
    setDraftConfig(next);
    setNewForbiddenName('');
  };

  const handleRemoveForbiddenName = (name: string) => {
    setDraftConfig({
      ...draftConfig,
      forbiddenNames: draftConfig.forbiddenNames.filter((n) => n !== name),
    });
  };

  const downloadCsv = (filename: string, headers: string[], rows: Array<Array<string | number | boolean>>) => {
    const escapeCell = (val: string | number | boolean) => {
      const str = String(val ?? '');
      if (/[",\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const csvContent = [headers.join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // =========================================================================
  // LAYAR LOGIN / AKTIVASI / RESET PASSWORD ADMIN
  // =========================================================================
  if (!authToken) {
    return (
      <div
        id="admin-shell"
        className="h-dvh w-full bg-[#F4EFE6] text-[#4A3F35] overflow-y-auto overflow-x-hidden cozy-scroll flex items-start sm:items-center justify-center p-4 pb-10"
      >
        <div className="w-full max-w-md my-auto bg-[#EAE0D2] border-2 border-[#D4C5B0] rounded-3xl p-5 sm:p-6 shadow-xl">
          <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#D4C5B0]">
            <div className="flex items-center gap-2.5">
              <img
                src="/icon.svg"
                alt="Logo TerMuWo: Termul vs. Terwo"
                className="w-9 h-9 rounded-xl bg-[#1E4126] border border-[#4A3420]/30"
              />
              <div>
                <h1 className="font-cozy font-bold text-lg leading-tight text-[#4A3F35]">
                  Dashboard Admin
                </h1>
                <p className="text-[11px] font-semibold text-[#6E5D4B]">
                  TerMuWo: Termul vs. Terwo • Pengaturan Backend
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackToGame}
              className="bg-[#FFFDF8] hover:bg-white border border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer"
            >
              🎮 Ke Game
            </button>
          </div>

          {statusLoading ? (
            <div className="py-8 text-center text-sm font-cozy text-[#6E5D4B]">
              Memeriksa status keamanan backend...
            </div>
          ) : showResetOnLogin ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                  🔑 Reset Password Admin
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowResetOnLogin(false);
                    setAuthError('');
                  }}
                  className="text-xs font-bold text-[#6E5D4B] hover:underline cursor-pointer"
                >
                  ← Kembali Login
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setResetMode('google')}
                  className={`py-1.5 px-2 rounded-xl text-xs font-cozy font-bold border cursor-pointer ${
                    resetMode === 'google'
                      ? 'bg-[#63945B] border-[#4F7A48] text-white'
                      : 'bg-[#FFFDF8] border-[#D4C5B0] text-[#5C4D3C]'
                  }`}
                >
                  🔐 Via Google Pemilik
                </button>
                <button
                  type="button"
                  onClick={() => setResetMode('current')}
                  className={`py-1.5 px-2 rounded-xl text-xs font-cozy font-bold border cursor-pointer ${
                    resetMode === 'current'
                      ? 'bg-[#63945B] border-[#4F7A48] text-white'
                      : 'bg-[#FFFDF8] border-[#D4C5B0] text-[#5C4D3C]'
                  }`}
                >
                  🔄 Pakai Password Lama
                </button>
              </div>

              {resetMode === 'google' ? (
                <form onSubmit={handleResetPasswordWithGoogle} className="flex flex-col gap-2.5">
                  <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-3 text-[11px] text-[#6E5D4B] leading-relaxed">
                    Masukkan password baru lalu klik verifikasi akun Google pemilik{' '}
                    <strong>{adminStatus.ownerGoogleEmail}</strong> untuk mereset akses admin secara aman.
                  </div>
                  <label className="text-xs font-bold text-[#5C4D3C]">
                    Username Admin
                    <input
                      type="text"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      required
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm font-bold"
                    />
                  </label>
                  <label className="text-xs font-bold text-[#5C4D3C]">
                    Password Baru
                    <input
                      type="password"
                      value={resetNewPwd}
                      onChange={(e) => setResetNewPwd(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      required
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm"
                    />
                  </label>
                  <label className="text-xs font-bold text-[#5C4D3C]">
                    Konfirmasi Password Baru
                    <input
                      type="password"
                      value={resetConfirmPwd}
                      onChange={(e) => setResetConfirmPwd(e.target.value)}
                      placeholder="Ulangi password baru"
                      required
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm"
                    />
                  </label>
                  {authError && (
                    <div className="text-xs font-bold text-[#B84A42] bg-[#FCE8E6] border border-[#F0B4AE] px-3 py-2 rounded-xl">
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="btn-cozy font-cozy font-bold text-sm py-2.5 rounded-2xl cursor-pointer"
                  >
                    {authBusy ? 'Memverifikasi Google...' : '🔐 Verifikasi Google & Reset Password'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPasswordWithCurrent} className="flex flex-col gap-2.5">
                  <label className="text-xs font-bold text-[#5C4D3C]">
                    Username Admin
                    <input
                      type="text"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      required
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm font-bold"
                    />
                  </label>
                  <label className="text-xs font-bold text-[#5C4D3C]">
                    Password Saat Ini
                    <input
                      type="password"
                      value={resetCurrentPwd}
                      onChange={(e) => setResetCurrentPwd(e.target.value)}
                      required
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm"
                    />
                  </label>
                  <label className="text-xs font-bold text-[#5C4D3C]">
                    Password Baru
                    <input
                      type="password"
                      value={resetNewPwd}
                      onChange={(e) => setResetNewPwd(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      required
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm"
                    />
                  </label>
                  <label className="text-xs font-bold text-[#5C4D3C]">
                    Konfirmasi Password Baru
                    <input
                      type="password"
                      value={resetConfirmPwd}
                      onChange={(e) => setResetConfirmPwd(e.target.value)}
                      required
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm"
                    />
                  </label>
                  {authError && (
                    <div className="text-xs font-bold text-[#B84A42] bg-[#FCE8E6] border border-[#F0B4AE] px-3 py-2 rounded-xl">
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="btn-cozy font-cozy font-bold text-sm py-2.5 rounded-2xl cursor-pointer"
                  >
                    {authBusy ? 'Menyimpan...' : '💾 Simpan Password Baru'}
                  </button>
                </form>
              )}
            </div>
          ) : adminStatus.needsSetup ? (
            <form onSubmit={handleSetupFirstTime} className="flex flex-col gap-3">
              <div className="bg-[#FFF9E8] border border-[#E5C158] rounded-2xl p-3 text-xs text-[#6E5D4B] leading-relaxed">
                <strong>Aktivasi Admin Pertama Kali:</strong> Tetapkan username (mis.{' '}
                <code>latiefix</code>) &amp; password pilihanmu untuk mengunci akses Dashboard Backend
                (password langsung di-hash dengan <code>scrypt</code> di server).
              </div>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Username Admin
                <input
                  type="text"
                  id="admin-setup-username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  required
                  className="mt-1 w-full px-3.5 py-2.5 rounded-2xl bg-white border-2 border-[#D4C5B0] focus:border-[#84B37B] focus:outline-none text-sm font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Password Admin Baru
                <input
                  type="password"
                  id="admin-setup-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password admin..."
                  required
                  className="mt-1 w-full px-3.5 py-2.5 rounded-2xl bg-white border-2 border-[#D4C5B0] focus:border-[#84B37B] focus:outline-none text-sm"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Konfirmasi Password
                <input
                  type="password"
                  id="admin-setup-confirm"
                  value={setupConfirmPassword}
                  onChange={(e) => setSetupConfirmPassword(e.target.value)}
                  placeholder="Ulangi password..."
                  required
                  className="mt-1 w-full px-3.5 py-2.5 rounded-2xl bg-white border-2 border-[#D4C5B0] focus:border-[#84B37B] focus:outline-none text-sm"
                />
              </label>
              {authError && (
                <div className="text-xs font-bold text-[#B84A42] bg-[#FCE8E6] border border-[#F0B4AE] px-3 py-2 rounded-xl">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                id="admin-setup-submit"
                disabled={authBusy}
                className="btn-cozy font-cozy font-bold text-sm py-2.5 rounded-2xl shadow-md cursor-pointer"
              >
                {authBusy ? 'Mengaktifkan...' : '🔐 Aktifkan & Masuk Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="flex flex-col gap-3">
              <label className="text-xs font-bold text-[#5C4D3C]">
                Username
                <input
                  type="text"
                  id="admin-login-username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  required
                  className="mt-1 w-full px-3.5 py-2.5 rounded-2xl bg-white border-2 border-[#D4C5B0] focus:border-[#84B37B] focus:outline-none text-sm font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Password
                <input
                  type="password"
                  id="admin-login-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password admin..."
                  required
                  className="mt-1 w-full px-3.5 py-2.5 rounded-2xl bg-white border-2 border-[#D4C5B0] focus:border-[#84B37B] focus:outline-none text-sm"
                />
              </label>
              {authError && (
                <div className="text-xs font-bold text-[#B84A42] bg-[#FCE8E6] border border-[#F0B4AE] px-3 py-2 rounded-xl">
                  {authError}
                </div>
              )}
              {authSuccess && (
                <div className="text-xs font-bold text-[#4F8546] bg-[#E5F2DF] border border-[#84B37B] px-3 py-2 rounded-xl">
                  {authSuccess}
                </div>
              )}
              <button
                type="submit"
                id="admin-login-submit"
                disabled={authBusy}
                className="btn-cozy font-cozy font-bold text-sm py-2.5 rounded-2xl shadow-md cursor-pointer"
              >
                {authBusy ? 'Memverifikasi...' : '🔓 Masuk Dashboard Admin'}
              </button>
              <button
                type="button"
                id="admin-forgot-password-btn"
                onClick={() => {
                  setShowResetOnLogin(true);
                  setAuthError('');
                }}
                className="w-full bg-[#FFFDF8] hover:bg-white border border-[#D4C5B0] text-[#7A5C28] font-cozy font-bold text-xs py-2 rounded-xl cursor-pointer"
              >
                🔑 Reset Password
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Gabungkan daftar skor aktif untuk moderasi & agregat statistik bermain
  const mergedScoreList = [...globalEntries, ...localEntries].filter(
    (item, index, arr) => arr.findIndex((other) => other.id === item.id) === index
  );
  const fullCloudSource = allCloudEntries.length > 0 ? allCloudEntries : globalEntries;
  const fullCloudById = new Map(fullCloudSource.map((e) => [e.id, e]));
  const hiddenIds = draftConfig.hiddenLeaderboardIds || [];
  const hiddenEntries = hiddenIds.map((id) => fullCloudById.get(id) || null);
  const recentModerationList = (
    recentCloudEntries.length > 0
      ? recentCloudEntries.filter((e) => !hiddenIds.includes(e.id))
      : [...mergedScoreList].sort(
          (a, b) => (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0)
        )
  );
  const activeModerationList = scoreSortMode === 'recent' ? recentModerationList : mergedScoreList;

  const totalLeaderboardRuns = mergedScoreList.reduce((acc, e) => acc + Math.max(1, e.gamesPlayed || 1), 0);
  const totalLeaderboardWins = mergedScoreList.reduce((acc, e) => acc + Math.max(0, e.gamesWon || 0), 0);
  const leaderboardWinRatePct =
    totalLeaderboardRuns > 0 ? Math.round((totalLeaderboardWins / totalLeaderboardRuns) * 100) : 0;
  const highestScoreEntry = mergedScoreList.reduce<LeaderboardEntry | null>(
    (best, cur) => (!best || cur.bestScore > best.bestScore ? cur : best),
    null
  );

  const trackingMetaValid = Boolean(sanitizeMetaPixelId(draftConfig.tracking.metaPixelId));
  const trackingGtmValid = Boolean(sanitizeGtmId(draftConfig.tracking.gtmId));
  const trackingGa4Valid = Boolean(sanitizeGa4Id(draftConfig.tracking.ga4Id));
  const trackingBingValid = Boolean(sanitizeVerificationToken(draftConfig.tracking.bingSiteVerification));
  const trackingClarityValid = Boolean(sanitizeClarityId(draftConfig.tracking.clarityProjectId));
  const trackingCloudflareValid = Boolean(
    sanitizeCloudflareToken(draftConfig.tracking.cloudflareBeaconToken)
  );

  // =========================================================================
  // DASHBOARD ADMIN TEROTENTIKASI
  // =========================================================================
  return (
    <div
      id="admin-shell"
      className="h-dvh w-full bg-[#F4EFE6] text-[#4A3F35] overflow-y-auto overflow-x-hidden cozy-scroll flex flex-col"
    >
      {/* Header Top */}
      <header className="w-full bg-[#EAE0D2] border-b-2 border-[#D4C5B0] px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:sticky sm:top-0 z-30 shadow-xs shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon.svg"
            alt="Logo"
            className="w-8 h-8 rounded-xl bg-[#1E4126] border border-[#4A3420]/30 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-cozy font-bold text-sm sm:text-base text-[#4A3F35] truncate">
              Backend Dashboard • {draftConfig.branding.gameTitle}
            </div>
            <div className="text-[11px] text-[#6E5D4B] font-semibold truncate">
              Admin: <strong>{adminUsername}</strong> • Versi Config #{draftConfig.configVersion}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button
            type="button"
            id="admin-save-header-btn"
            onClick={() => void handleSaveConfig()}
            disabled={busyAction}
            className="btn-cozy font-cozy font-bold text-xs px-3 sm:px-3.5 py-2 rounded-xl shadow-xs cursor-pointer"
          >
            {busyAction ? 'Menyimpan...' : '💾 Simpan'}
          </button>
          <button
            type="button"
            onClick={onBackToGame}
            className="bg-[#FFFDF8] hover:bg-white border border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold text-xs px-3 py-2 rounded-xl cursor-pointer"
          >
            🎮 Lihat Game
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="bg-[#FCE8E6] hover:bg-[#F9D7D3] border border-[#E6A29B] text-[#B84A42] font-cozy font-bold text-xs px-3 py-2 rounded-xl cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </header>

      {toastMsg && (
        <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 shrink-0">
          <div
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold border shadow-xs ${
              toastMsg.type === 'ok'
                ? 'bg-[#E5F2DF] border-[#84B37B] text-[#35632E]'
                : 'bg-[#FCE8E6] border-[#F0B4AE] text-[#B84A42]'
            }`}
          >
            {toastMsg.text}
          </div>
        </div>
      )}

      {/* Navigasi Tab (Horizontal scroll rapi di mobile, wrap rapi di tablet/desktop) */}
      <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 shrink-0">
        <div className="flex flex-nowrap sm:flex-wrap gap-1.5 bg-[#EAE0D2] border border-[#D4C5B0] p-1.5 rounded-2xl overflow-x-auto cozy-scroll">
          {(
            [
              { id: 'analytics', label: '📈 Statistik Pengunjung' },
              { id: 'news', label: '📰 Berita & Artikel' },
              { id: 'tracking', label: '📊 Tracking & SEO' },
              { id: 'overview', label: '🛠️ Status & Reset' },
              { id: 'moderation', label: '🧹 Skor & Nama' },
              { id: 'ads', label: '📢 Iklan & Smartlink' },
              { id: 'branding', label: '🎨 Nama & Teks' },
              { id: 'gameplay', label: '⚖️ Keseimbangan' },
              { id: 'security', label: '🔑 Password & Cloud' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              id={`admin-tab-${t.id}`}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-xl font-cozy font-bold text-xs transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-[#63945B] text-white shadow-xs'
                  : 'bg-[#FFFDF8] text-[#5C4D3C] hover:bg-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Konten Tab */}
      <main className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-4 pb-20 shrink-0">
        {activeTab === 'analytics' && (() => {
          const summaryActive = aggregateAnalyticsSessions(
            analyticsSessions,
            analyticsRange,
            customFromDate,
            customToDate
          );
          const todayCount = aggregateAnalyticsSessions(analyticsSessions, 'today').totalVisitors;
          const sevenDayCount = aggregateAnalyticsSessions(analyticsSessions, '7d').totalVisitors;
          const thirtyDayCount = aggregateAnalyticsSessions(analyticsSessions, '30d').totalVisitors;
          const ninetyDayCount = aggregateAnalyticsSessions(analyticsSessions, '90d').totalVisitors;
          const lifetimeCount = analyticsSessions.length;
          const maxDailyVisitors = Math.max(
            1,
            ...summaryActive.dailySeries.map((pt) => pt.visitors)
          );

          return (
            <div className="flex flex-col gap-4">
              {/* Filter Periode & Refresh */}
              <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                      📈 Statistik Pengunjung &amp; Aktivitas Bermain
                    </h2>
                    <p className="text-[11px] text-[#6E5D4B]">
                      Ringkasan sesi nyata: kunjungan awal, pengisian nama, durasi bermain, perangkat, dan wilayah.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          `statistik-pengunjung-${getJakartaDateKey()}.csv`,
                          [
                            'sessionId',
                            'dateKey',
                            'stage',
                            'deviceType',
                            'timezoneRegion',
                            'regionProvince',
                            'regionCity',
                            'gamesPlayedCount',
                            'gamesWonCount',
                            'gamesLostCount',
                            'playDurationSec',
                            'siteDurationSec',
                          ],
                          analyticsSessions.map((s) => [
                            s.sessionId,
                            s.dateKey,
                            s.stage,
                            s.deviceType,
                            s.timezoneRegion,
                            s.regionProvince || '',
                            s.regionCity || '',
                            s.gamesPlayedCount,
                            s.gamesWonCount,
                            s.gamesLostCount,
                            s.playDurationSec,
                            s.siteDurationSec,
                          ])
                        )
                      }
                      className="bg-[#FFFDF8] hover:bg-white border border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      ⬇️ Export CSV
                    </button>
                    <button
                      type="button"
                      id="admin-refresh-analytics-btn"
                      onClick={() => void loadAdminAnalytics()}
                      disabled={analyticsLoading}
                      className="bg-[#F4EFE6] hover:bg-white border border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      {analyticsLoading ? 'Memuat...' : '🔄 Muat Ulang'}
                    </button>
                    {!confirmResetAnalytics ? (
                      <button
                        type="button"
                        onClick={() => setConfirmResetAnalytics(true)}
                        className="bg-[#FCE8E6] hover:bg-[#F9D7D3] border border-[#E6A29B] text-[#B84A42] font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        Reset Statistik
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleResetAnalytics()}
                          disabled={busyAction}
                          className="bg-[#B84A42] text-white font-cozy font-bold text-xs px-2.5 py-1.5 rounded-xl cursor-pointer"
                        >
                          Ya, Nolkan
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetAnalytics(false)}
                          className="bg-[#EAE0D2] text-[#5C4D3C] font-cozy font-bold text-xs px-2 py-1.5 rounded-xl cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Ringkasan Cepat Lintas Periode */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(
                    [
                      { id: 'today', label: 'Hari Ini', val: todayCount },
                      { id: '7d', label: '7 Hari', val: sevenDayCount },
                      { id: '30d', label: '30 Hari', val: thirtyDayCount },
                      { id: '90d', label: '3 Bulan', val: ninetyDayCount },
                      { id: 'all', label: 'Sepanjang Publish', val: lifetimeCount },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAnalyticsRange(item.id)}
                      className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                        analyticsRange === item.id
                          ? 'bg-[#E5F2DF] border-[#63945B]'
                          : 'bg-[#F4EFE6] border-[#D4C5B0] hover:bg-white'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-[#6E5D4B]">{item.label}</div>
                      <div className="font-cozy font-bold text-xl text-[#4A3F35] tabular-nums">
                        {item.val.toLocaleString('id-ID')}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Rentang Waktu Terpilih */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#EAE0D2]">
                  <button
                    type="button"
                    onClick={() => setAnalyticsRange('custom')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-cozy font-bold border cursor-pointer ${
                      analyticsRange === 'custom'
                        ? 'bg-[#63945B] border-[#4F7A48] text-white'
                        : 'bg-[#F4EFE6] border-[#D4C5B0] text-[#5C4D3C]'
                    }`}
                  >
                    Rentang Terpilih
                  </button>
                  <label className="text-[11px] font-bold text-[#6E5D4B] flex items-center gap-1.5">
                    <span>Dari</span>
                    <input
                      type="date"
                      value={customFromDate}
                      onChange={(e) => {
                        setCustomFromDate(e.target.value);
                        setAnalyticsRange('custom');
                      }}
                      className="px-2 py-1 rounded-lg bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#6E5D4B] flex items-center gap-1.5">
                    <span>Sampai</span>
                    <input
                      type="date"
                      value={customToDate}
                      onChange={(e) => {
                        setCustomToDate(e.target.value);
                        setAnalyticsRange('custom');
                      }}
                      className="px-2 py-1 rounded-lg bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                  {summaryActive.fromDateKey && summaryActive.toDateKey && (
                    <span className="text-[11px] text-[#7D6B58] font-mono ml-auto">
                      Periode: {summaryActive.fromDateKey} s/d {summaryActive.toDateKey}
                    </span>
                  )}
                </div>
              </div>

              {analyticsError && (
                <div className="bg-[#FCE8E6] border border-[#E6A29B] text-[#B84A42] px-4 py-2.5 rounded-2xl text-xs font-bold">
                  {analyticsError}
                </div>
              )}

              {/* KPI Kedalaman Kunjungan & Durasi Bermain */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-3.5">
                  <div className="text-[11px] font-bold text-[#6E5D4B]">Total Pengunjung (Periode)</div>
                  <div className="font-cozy font-bold text-2xl text-[#4A3F35] tabular-nums mt-0.5">
                    {summaryActive.totalVisitors.toLocaleString('id-ID')}
                  </div>
                  <div className="text-[10px] text-[#7D6B58] mt-1 tabular-nums">
                    Rerata lama di web: {formatDurationIndo(summaryActive.avgSiteDurationSec)}
                  </div>
                </div>

                <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-3.5">
                  <div className="text-[11px] font-bold text-[#6E5D4B]">Hanya Halaman Depan</div>
                  <div className="font-cozy font-bold text-2xl text-[#8C6D3B] tabular-nums mt-0.5">
                    {summaryActive.frontpageOnlyCount.toLocaleString('id-ID')}
                  </div>
                  <div className="text-[10px] text-[#7D6B58] mt-1 tabular-nums">
                    {summaryActive.totalVisitors > 0
                      ? `${Math.round((summaryActive.frontpageOnlyCount / summaryActive.totalVisitors) * 100)}%`
                      : '0%'}{' '}
                    tidak lanjut isi nama/main
                  </div>
                </div>

                <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-3.5">
                  <div className="text-[11px] font-bold text-[#6E5D4B]">Input Nama &amp; Mulai Main</div>
                  <div className="font-cozy font-bold text-2xl text-[#4F8546] tabular-nums mt-0.5">
                    {summaryActive.startedGameCount.toLocaleString('id-ID')}
                  </div>
                  <div className="text-[10px] text-[#7D6B58] mt-1 tabular-nums">
                    Isi nama: {summaryActive.enteredNameTotalCount} • Selesai ronde:{' '}
                    {summaryActive.completedGameCount} ({summaryActive.conversionStartRatePct}%)
                  </div>
                </div>

                <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-3.5">
                  <div className="text-[11px] font-bold text-[#6E5D4B]">Rata-rata Lama Main</div>
                  <div className="font-cozy font-bold text-2xl text-[#4A3F35] tabular-nums mt-0.5">
                    {formatDurationIndo(summaryActive.avgPlayDurationSec)}
                  </div>
                  <div className="text-[10px] text-[#7D6B58] mt-1 tabular-nums">
                    Total main: {formatDurationIndo(summaryActive.totalPlayDurationSec)}
                  </div>
                </div>
              </div>

              {/* Grafik Tren Harian + Perangkat */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-cozy font-bold text-sm text-[#4A3F35]">
                      Tren Harian Pengunjung vs Mulai Bermain
                    </h3>
                    <span className="text-[10px] text-[#7D6B58]">Maks. 14 hari terakhir</span>
                  </div>
                  {summaryActive.dailySeries.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#7D6B58]">
                      Belum ada kunjungan tercatat pada rentang waktu ini.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {summaryActive.dailySeries.map((pt) => {
                        const visW = Math.max(4, Math.round((pt.visitors / maxDailyVisitors) * 100));
                        const playW =
                          pt.players > 0
                            ? Math.max(4, Math.round((pt.players / maxDailyVisitors) * 100))
                            : 0;
                        return (
                          <div key={pt.dateKey} className="flex items-center gap-2 text-[11px]">
                            <span className="font-mono text-[#6E5D4B] w-20 shrink-0 tabular-nums">
                              {pt.dateKey}
                            </span>
                            <div className="flex-1 bg-[#F4EFE6] rounded-md h-4 overflow-hidden relative">
                              <div
                                className="h-full bg-[#D4C5B0] rounded-md"
                                style={{ width: `${visW}%` }}
                              />
                              {playW > 0 && (
                                <div
                                  className="h-full bg-[#63945B] rounded-md absolute inset-y-0 left-0"
                                  style={{ width: `${playW}%` }}
                                />
                              )}
                            </div>
                            <span className="font-mono text-[#4A3F35] w-24 text-right shrink-0 tabular-nums">
                              {pt.visitors} / {pt.players} main
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Perangkat Pengunjung */}
                <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-4 flex flex-col gap-2.5">
                  <h3 className="font-cozy font-bold text-sm text-[#4A3F35]">
                    Perangkat Pengunjung
                  </h3>
                  <div className="flex flex-col gap-2 text-xs">
                    {(
                      [
                        { key: 'smartphone', label: '📱 Smartphone' },
                        { key: 'tablet', label: '📲 Tablet' },
                        { key: 'desktop', label: '💻 Desktop' },
                      ] as const
                    ).map((dev) => {
                      const count = summaryActive.devices[dev.key];
                      const pct =
                        summaryActive.totalVisitors > 0
                          ? Math.round((count / summaryActive.totalVisitors) * 100)
                          : 0;
                      return (
                        <div key={dev.key} className="flex flex-col gap-1">
                          <div className="flex justify-between font-bold text-[#5C4D3C]">
                            <span>{dev.label}</span>
                            <span className="tabular-nums">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 bg-[#F4EFE6] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#63945B] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Lokasi Indonesia (Kota, Provinsi, Zona Waktu) & Transparansi Demografi */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-4 flex flex-col gap-3">
                  <h3 className="font-cozy font-bold text-sm text-[#4A3F35]">
                    Sebaran Kota &amp; Provinsi Indonesia
                  </h3>
                  {summaryActive.hasProxyGeoData ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <div className="font-bold text-[#6E5D4B] mb-1.5">Provinsi Terdeteksi</div>
                        {summaryActive.provinces.length === 0 ? (
                          <div className="text-[#7D6B58]">Belum ada provinsi terdeteksi.</div>
                        ) : (
                          <div className="flex flex-col gap-1">
                            {summaryActive.provinces.map((p) => (
                              <div key={p.label} className="flex justify-between border-b border-[#EAE0D2] py-1">
                                <span className="truncate">{p.label}</span>
                                <span className="font-mono font-bold tabular-nums">
                                  {p.count} ({p.percent}%)
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-[#6E5D4B] mb-1.5">Kota Terdeteksi</div>
                        {summaryActive.cities.length === 0 ? (
                          <div className="text-[#7D6B58]">Belum ada kota terdeteksi.</div>
                        ) : (
                          <div className="flex flex-col gap-1">
                            {summaryActive.cities.map((c) => (
                              <div key={c.label} className="flex justify-between border-b border-[#EAE0D2] py-1">
                                <span className="truncate">{c.label}</span>
                                <span className="font-mono font-bold tabular-nums">
                                  {c.count} ({c.percent}%)
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 text-xs">
                      <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-xl p-2.5 text-[11px] text-[#6E5D4B]">
                        Header kota/provinsi dari server proxy belum tersedia pada lingkungan saat ini,
                        sehingga wilayah ditampilkan secara akurat berdasarkan <strong>Zona Waktu Perangkat</strong>:
                      </div>
                      {summaryActive.timezones.length === 0 ? (
                        <div className="text-[#7D6B58]">Belum ada data zona waktu pada periode ini.</div>
                      ) : (
                        summaryActive.timezones.map((tz) => (
                          <div key={tz.label} className="flex justify-between border-b border-[#EAE0D2] py-1">
                            <span>{tz.label}</span>
                            <span className="font-mono font-bold tabular-nums">
                              {tz.count} ({tz.percent}%)
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Transparansi Parameter Demografi (Jenis Kelamin & Usia) */}
                <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-4 flex flex-col gap-2.5">
                  <h3 className="font-cozy font-bold text-sm text-[#4A3F35]">
                    Transparansi Data (Jenis Kelamin &amp; Usia)
                  </h3>
                  <div className="bg-[#FFF9E8] border border-[#E5C158] rounded-xl p-3 text-xs text-[#6E5D4B] leading-relaxed">
                    <strong>Jenis Kelamin &amp; Usia tidak ditampilkan sebagai angka tebakan</strong> karena
                    browser web tidak menyediakan data demografis pengunjung secara otomatis, dan menebak dari
                    nama panggilan Penjaga Kebun tidak akurat.
                  </div>
                  <ul className="text-[11px] text-[#6E5D4B] list-disc pl-4 space-y-1">
                    <li>
                      <strong>Akurat 100%:</strong> Jumlah pengunjung per periode (Hari Ini, 7 Hari, 30 Hari,
                      3 Bulan, Rentang Terpilih, Sepanjang Publish), yang berhenti di halaman depan, input nama,
                      durasi bermain aktif, dan jenis perangkat (HP/Tablet/Desktop).
                    </li>
                    <li>
                      <strong>Lokasi Kota/Provinsi:</strong> Otomatis muncul saat host/CDN (seperti Cloud Run /
                      Cloudflare) meneruskan header geo; jika tidak, sistem memakai Zona Waktu (WIB/WITA/WIT)
                      secara jujur.
                    </li>
                    <li>
                      <strong>Jika butuh usia &amp; gender:</strong> Hanya bisa akurat bila suatu saat
                      menambahkan pilihan profil sukarela atau mengaktifkan Google Analytics 4 (Google Signals).
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          );
        })()}

        {activeTab === 'tracking' && (
          <div className="flex flex-col gap-4">
            <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                    📊 Integrasi Meta Pixel, Google Tag Manager (GTM) &amp; Google Analytics 4
                  </h2>
                  <p className="text-xs text-[#6E5D4B] mt-0.5">
                    Masukkan ID resmi di bawah ini lalu klik <strong>💾 Simpan</strong>. Skrip hanya dijalankan di halaman publik game (tidak dimuat di halaman <code>/admin</code>).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveConfig()}
                  disabled={busyAction}
                  className="btn-cozy font-cozy font-bold text-xs px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  {busyAction ? 'Menyimpan...' : '💾 Simpan Tracking & SEO'}
                </button>
              </div>

              {/* Status Indikator Tag Aktif */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#6E5D4B]">Meta Pixel</div>
                    <div className="font-cozy font-bold text-xs text-[#4A3F35]">
                      {draftConfig.tracking.enableMetaPixel && trackingMetaValid
                        ? `🟢 Aktif (${sanitizeMetaPixelId(draftConfig.tracking.metaPixelId)})`
                        : draftConfig.tracking.enableMetaPixel
                        ? '🟡 ID Belum Valid (10-20 digit)'
                        : '⚪ Nonaktif'}
                    </div>
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#6E5D4B]">Google Tag Manager</div>
                    <div className="font-cozy font-bold text-xs text-[#4A3F35]">
                      {draftConfig.tracking.enableGtm && trackingGtmValid
                        ? `🟢 Aktif (${sanitizeGtmId(draftConfig.tracking.gtmId)})`
                        : draftConfig.tracking.enableGtm
                        ? '🟡 Format wajib GTM-XXXXXXX'
                        : '⚪ Nonaktif'}
                    </div>
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#6E5D4B]">Google Analytics 4</div>
                    <div className="font-cozy font-bold text-xs text-[#4A3F35]">
                      {draftConfig.tracking.enableGa4 && trackingGa4Valid
                        ? `🟢 Aktif (${sanitizeGa4Id(draftConfig.tracking.ga4Id)})`
                        : draftConfig.tracking.enableGa4
                        ? '🟡 Format wajib G-XXXXXXXXXX'
                        : '⚪ Nonaktif'}
                    </div>
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#6E5D4B]">Bing Webmaster</div>
                    <div className="font-cozy font-bold text-xs text-[#4A3F35]">
                      {draftConfig.tracking.enableBingVerification && trackingBingValid
                        ? '🟢 Meta Aktif'
                        : draftConfig.tracking.enableBingVerification
                        ? '🟡 Token Belum Valid'
                        : '⚪ Nonaktif'}
                    </div>
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#6E5D4B]">Microsoft Clarity</div>
                    <div className="font-cozy font-bold text-xs text-[#4A3F35]">
                      {draftConfig.tracking.enableClarity && trackingClarityValid
                        ? `🟢 Aktif (${sanitizeClarityId(draftConfig.tracking.clarityProjectId)})`
                        : draftConfig.tracking.enableClarity
                        ? '🟡 Project ID Belum Valid'
                        : '⚪ Nonaktif'}
                    </div>
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#6E5D4B]">Cloudflare Web Analytics</div>
                    <div className="font-cozy font-bold text-xs text-[#4A3F35]">
                      {draftConfig.tracking.enableCloudflareAnalytics && trackingCloudflareValid
                        ? '🟢 Beacon Aktif'
                        : draftConfig.tracking.enableCloudflareAnalytics
                        ? '🟡 Token Belum Valid'
                        : '⚪ Nonaktif'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Form Input Meta Pixel, GTM, GA4, dan Verifikasi Search Console */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Meta Pixel */}
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3.5 flex flex-col gap-2.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="font-cozy font-bold text-xs text-[#4A3F35]">
                      📘 Aktifkan Meta Pixel (Facebook / IG Ads)
                    </span>
                    <input
                      type="checkbox"
                      id="tracking-toggle-meta"
                      checked={draftConfig.tracking.enableMetaPixel}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: { ...draftConfig.tracking, enableMetaPixel: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-[#63945B]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#5C4D3C]">
                    Meta Pixel ID (angka 10–20 digit)
                    <input
                      type="text"
                      id="tracking-input-meta"
                      inputMode="numeric"
                      value={draftConfig.tracking.metaPixelId}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            metaPixelId: e.target.value.replace(/[^\d]/g, '').slice(0, 20),
                          },
                        })
                      }
                      placeholder="Contoh: 123456789012345"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                </div>

                {/* Google Tag Manager */}
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3.5 flex flex-col gap-2.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="font-cozy font-bold text-xs text-[#4A3F35]">
                      🏷️ Aktifkan Google Tag Manager (GTM)
                    </span>
                    <input
                      type="checkbox"
                      id="tracking-toggle-gtm"
                      checked={draftConfig.tracking.enableGtm}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: { ...draftConfig.tracking, enableGtm: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-[#63945B]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#5C4D3C]">
                    GTM Container ID (format GTM-XXXXXXX)
                    <input
                      type="text"
                      id="tracking-input-gtm"
                      value={draftConfig.tracking.gtmId}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            gtmId: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 18),
                          },
                        })
                      }
                      placeholder="Contoh: GTM-ABC1234"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                </div>

                {/* Google Analytics 4 */}
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3.5 flex flex-col gap-2.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="font-cozy font-bold text-xs text-[#4A3F35]">
                      📈 Aktifkan Google Analytics 4 (GA4)
                    </span>
                    <input
                      type="checkbox"
                      id="tracking-toggle-ga4"
                      checked={draftConfig.tracking.enableGa4}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: { ...draftConfig.tracking, enableGa4: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-[#63945B]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#5C4D3C]">
                    GA4 Measurement ID (format G-XXXXXXXXXX)
                    <input
                      type="text"
                      id="tracking-input-ga4"
                      value={draftConfig.tracking.ga4Id}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            ga4Id: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 18),
                          },
                        })
                      }
                      placeholder="Contoh: G-XXXXXXXXXX"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                </div>

                {/* Verifikasi Search Console & Event Gameplay */}
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3.5 flex flex-col gap-2.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="font-cozy font-bold text-xs text-[#4A3F35]">
                      🎮 Kirim Event Gameplay Otomatis
                    </span>
                    <input
                      type="checkbox"
                      checked={draftConfig.tracking.trackGameplayEvents}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            trackGameplayEvents: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-[#63945B]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#5C4D3C]">
                    Kode Meta Google Search Console (opsional)
                    <input
                      type="text"
                      id="tracking-input-gsc"
                      value={draftConfig.tracking.googleSiteVerification}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            googleSiteVerification: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
                          },
                        })
                      }
                      placeholder="Tempel token verification content saja"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                </div>

                {/* Bing Webmaster Verification */}
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3.5 flex flex-col gap-2.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="font-cozy font-bold text-xs text-[#4A3F35]">
                      🔎 Bing Webmaster (<code>msvalidate.01</code>)
                    </span>
                    <input
                      type="checkbox"
                      id="tracking-toggle-bing"
                      checked={draftConfig.tracking.enableBingVerification}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            enableBingVerification: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-[#63945B]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#5C4D3C]">
                    Token Verifikasi Bing / Copilot Index
                    <input
                      type="text"
                      id="tracking-input-bing"
                      value={draftConfig.tracking.bingSiteVerification}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            bingSiteVerification: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
                          },
                        })
                      }
                      placeholder="Tempel isi content dari meta msvalidate.01"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                </div>

                {/* Microsoft Clarity & Cloudflare Web Analytics */}
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3.5 flex flex-col gap-2.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="font-cozy font-bold text-xs text-[#4A3F35]">
                      🔥 Microsoft Clarity (Heatmap &amp; Rekaman)
                    </span>
                    <input
                      type="checkbox"
                      id="tracking-toggle-clarity"
                      checked={draftConfig.tracking.enableClarity}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: { ...draftConfig.tracking, enableClarity: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-[#63945B]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#5C4D3C]">
                    Clarity Project ID
                    <input
                      type="text"
                      id="tracking-input-clarity"
                      value={draftConfig.tracking.clarityProjectId}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            clarityProjectId: e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 20),
                          },
                        })
                      }
                      placeholder="Contoh: o1a2b3c4d5"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 cursor-pointer pt-1 border-t border-[#DFD2C1]">
                    <span className="font-cozy font-bold text-xs text-[#4A3F35]">
                      ☁️ Cloudflare Web Analytics (Cookie-Free)
                    </span>
                    <input
                      type="checkbox"
                      id="tracking-toggle-cloudflare"
                      checked={draftConfig.tracking.enableCloudflareAnalytics}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            enableCloudflareAnalytics: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-[#63945B]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#5C4D3C]">
                    Cloudflare Beacon Token
                    <input
                      type="text"
                      id="tracking-input-cloudflare"
                      value={draftConfig.tracking.cloudflareBeaconToken}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          tracking: {
                            ...draftConfig.tracking,
                            cloudflareBeaconToken: e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 64),
                          },
                        })
                      }
                      placeholder="32 karakter hex token dari Cloudflare"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                    />
                  </label>
                </div>
              </div>

              <div className="bg-[#FFF9E8] border border-[#E5C158] rounded-2xl p-3 text-[11px] text-[#6E5D4B] leading-relaxed">
                <strong>Event otomatis yang dikirim ke Pixel / GTM / GA4:</strong>{' '}
                <code>start_game</code>, <code>wave_reached</code>, <code>game_win</code>,{' '}
                <code>game_lose</code>, <code>share_poster</code>, dan <code>ad_click</code> (tanpa mengirim PII pemain).
              </div>
            </div>
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Ringkasan Statistik */}
            <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 flex flex-col gap-3">
              <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                📊 Ringkasan Sistem &amp; Kesehatan Game
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-[#7D6B58]">Pemain di Peringkat</div>
                  <div className="font-cozy font-bold text-2xl text-[#4F8546]">
                    {mergedScoreList.length}
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-[#7D6B58]">Total Ronde &amp; Win Rate</div>
                  <div className="font-cozy font-bold text-xl text-[#4A3F35]">
                    {totalLeaderboardRuns} <span className="text-xs text-[#4F8546]">({leaderboardWinRatePct}%)</span>
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-[#7D6B58]">Skor Tertinggi</div>
                  <div className="font-cozy font-bold text-lg text-[#8C6D3B] truncate">
                    {highestScoreEntry ? highestScoreEntry.bestScore.toLocaleString('id-ID') : 0}
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-[#7D6B58]">Nama Diblokir</div>
                  <div className="font-cozy font-bold text-2xl text-[#B84A42]">
                    {draftConfig.forbiddenNames.length}
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-[#7D6B58]">Mode Game</div>
                  <div className="font-cozy font-bold text-sm mt-1">
                    {draftConfig.maintenanceMode ? '🚧 Maintenance' : '🟢 Aktif Online'}
                  </div>
                </div>
                <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-[#7D6B58]">Tag Tracking Aktif</div>
                  <div className="font-cozy font-bold text-xs mt-1 text-[#4A3F35]">
                    {[
                      draftConfig.tracking.enableMetaPixel && trackingMetaValid ? 'Pixel' : null,
                      draftConfig.tracking.enableGtm && trackingGtmValid ? 'GTM' : null,
                      draftConfig.tracking.enableGa4 && trackingGa4Valid ? 'GA4' : null,
                      draftConfig.tracking.enableBingVerification && trackingBingValid ? 'Bing' : null,
                      draftConfig.tracking.enableClarity && trackingClarityValid ? 'Clarity' : null,
                      draftConfig.tracking.enableCloudflareAnalytics && trackingCloudflareValid ? 'CF' : null,
                    ]
                      .filter(Boolean)
                      .join(' • ') || 'Belum ada'}
                  </div>
                </div>
              </div>

              <div className="bg-[#EAE0D2]/60 border border-[#D4C5B0] rounded-2xl p-3 text-xs flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">
                    ☁️ Sinkronisasi Cloud Firestore ({isOwnerGoogleConnected ? 'Terhubung' : 'Belum Terhubung'})
                  </span>
                  {isOwnerGoogleConnected ? (
                    <button
                      type="button"
                      onClick={() => void signOutAdminGoogle()}
                      className="text-[11px] font-bold text-[#B84A42] hover:underline cursor-pointer"
                    >
                      Putuskan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleConnectGoogleAdmin()}
                      className="bg-[#63945B] text-white font-cozy font-bold text-[11px] px-3 py-1 rounded-xl cursor-pointer"
                    >
                      Hubungkan Google Owner
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#6E5D4B]">
                  Hubungkan akun Google <strong>latiefix@gmail.com</strong> agar penghapusan skor
                  Firestore, pembacaan statistik Cloud, &amp; konfigurasi tersinkron langsung lintas perangkat.
                </p>
              </div>

              <div className="bg-[#FCE8E6]/70 border border-[#E6A29B] rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-cozy font-bold text-xs text-[#B84A42]">
                    🏆 Reset Peringkat Dari Nol
                  </div>
                  <div className="text-[11px] text-[#6E5D4B]">
                    Nolkan seluruh skor global &amp; lokal langsung dari dashboard kapan saja.
                  </div>
                </div>
                {!confirmWipeAll ? (
                  <button
                    type="button"
                    id="admin-quick-reset-scores-btn"
                    onClick={() => setConfirmWipeAll(true)}
                    className="bg-[#B84A42] hover:bg-[#9E3D36] text-white font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    🗑️ Reset Peringkat
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleResetAllScores()}
                      disabled={busyAction}
                      className="bg-[#B84A42] text-white font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer"
                    >
                      Ya, Nolkan!
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmWipeAll(false)}
                      className="bg-white border border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold text-xs px-2.5 py-1.5 rounded-xl cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Maintenance Mode */}
            <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 flex flex-col gap-3">
              <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                🚧 Mode Maintenance &amp; Peringkat
              </h2>
              <label className="flex items-center justify-between gap-3 bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl px-3.5 py-2.5 cursor-pointer">
                <div>
                  <div className="font-cozy font-bold text-xs text-[#4A3F35]">
                    Aktifkan Mode Maintenance
                  </div>
                  <div className="text-[11px] text-[#6E5D4B]">
                    Pengunjung akan melihat halaman pemeliharaan (halaman /admin tetap bisa dibuka).
                  </div>
                </div>
                <input
                  type="checkbox"
                  id="toggle-maintenance-mode"
                  checked={draftConfig.maintenanceMode}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, maintenanceMode: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#B84A42] cursor-pointer"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Judul Layar Maintenance
                <input
                  type="text"
                  value={draftConfig.maintenanceTitle}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, maintenanceTitle: e.target.value })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Pesan Untuk Pemain Saat Maintenance
                <textarea
                  rows={3}
                  value={draftConfig.maintenanceMessage}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, maintenanceMessage: e.target.value })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                />
              </label>

              <label className="flex items-center justify-between gap-3 bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl px-3.5 py-2.5 cursor-pointer">
                <div>
                  <div className="font-cozy font-bold text-xs text-[#4A3F35]">
                    Tampilkan Papan Peringkat Publik
                  </div>
                  <div className="text-[11px] text-[#6E5D4B]">
                    Nonaktifkan jika sedang ingin menyembunyikan daftar peringkat di game.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draftConfig.allowLeaderboard}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, allowLeaderboard: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#63945B] cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {activeTab === 'moderation' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Kelola Nama Terlarang */}
            <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                  ⛔ Daftar Nama Terlarang
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setDraftConfig({
                      ...draftConfig,
                      forbiddenNames: Array.from(
                        new Set([...DEFAULT_FORBIDDEN_NAMES, ...draftConfig.forbiddenNames])
                      ),
                    })
                  }
                  className="text-[11px] font-bold text-[#4F8546] hover:underline cursor-pointer"
                >
                  + Pulihkan Daftar Bawaan
                </button>
              </div>
              <p className="text-xs text-[#6E5D4B]">
                Pemain tidak bisa memulai permainan atau menyimpan skor bila memakai salah satu nama
                di bawah ini (tidak peka huruf besar/kecil).
              </p>

              <div className="flex gap-2">
                <input
                  type="text"
                  id="admin-add-forbidden-input"
                  value={newForbiddenName}
                  onChange={(e) => setNewForbiddenName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddForbiddenName();
                    }
                  }}
                  placeholder="Tambah nama terlarang..."
                  className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
                <button
                  type="button"
                  id="admin-add-forbidden-btn"
                  onClick={handleAddForbiddenName}
                  className="btn-cozy font-cozy font-bold text-xs px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  + Tambah
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {draftConfig.forbiddenNames.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1.5 bg-[#FCE8E6] border border-[#E6A29B] text-[#B84A42] font-cozy font-bold text-xs px-2.5 py-1 rounded-full"
                  >
                    <span>{name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveForbiddenName(name)}
                      aria-label={`Hapus ${name}`}
                      className="w-4 h-4 rounded-full bg-[#B84A42]/15 hover:bg-[#B84A42] hover:text-white flex items-center justify-center text-[10px] cursor-pointer"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleSaveConfig()}
                className="btn-cozy font-cozy font-bold text-xs py-2 rounded-xl cursor-pointer mt-1"
              >
                💾 Simpan Daftar Nama Terlarang
              </button>
            </div>

            {/* Moderasi Skor & Reset Total */}
            <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                  🏆 Daftar Skor &amp; Reset Total
                </h2>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        `peringkat-termuwo-${getJakartaDateKey()}.csv`,
                        ['id', 'guardName', 'bestScore', 'gamesPlayed', 'gamesWon', 'gamesLost', 'bestWave', 'deviceType', 'source', 'updatedAt'],
                        (scoreSortMode === 'recent' ? recentModerationList : mergedScoreList).map((e) => [
                          e.id,
                          e.guardName,
                          e.bestScore,
                          e.gamesPlayed,
                          e.gamesWon,
                          e.gamesLost ?? Math.max(0, e.gamesPlayed - e.gamesWon),
                          e.bestWave,
                          e.deviceType || '',
                          e.isCloud ? 'Cloud' : 'Lokal',
                          e.updatedAt || '',
                        ])
                      )
                    }
                    className="bg-[#F4EFE6] hover:bg-white border border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold text-xs px-2.5 py-1.5 rounded-xl cursor-pointer"
                  >
                    ⬇️ Export CSV
                  </button>
                  {!confirmWipeAll ? (
                    <button
                      type="button"
                      id="admin-wipe-all-scores-btn"
                      onClick={() => setConfirmWipeAll(true)}
                      className="bg-[#FCE8E6] hover:bg-[#F9D7D3] border border-[#E6A29B] text-[#B84A42] font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer"
                    >
                      🗑️ Reset Total Semua Skor
                    </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      id="admin-confirm-wipe-btn"
                      onClick={() => void handleResetAllScores()}
                      disabled={busyAction}
                      className="bg-[#B84A42] text-white font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer"
                    >
                      Ya, Hapus Semua!
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmWipeAll(false)}
                      className="bg-[#EAE0D2] text-[#5C4D3C] font-cozy font-bold text-xs px-2.5 py-1.5 rounded-xl cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                )}
                </div>
              </div>

              {/* Ringkasan Cloud & Filter Urutan */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl px-3 py-2">
                <div className="text-[11px] font-cozy text-[#5C4D3C] flex flex-wrap items-center gap-2">
                  <span>
                    ☁️ Total Cloud: <strong>{fullCloudSource.length}</strong>
                  </span>
                  <span className="text-[#C7B59D]">•</span>
                  <span>
                    Tampil: <strong>{globalEntries.length}</strong>
                  </span>
                  <span className="text-[#C7B59D]">•</span>
                  <span className={hiddenIds.length > 0 ? 'text-[#B84A42]' : ''}>
                    Disembunyikan: <strong>{hiddenIds.length}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setScoreSortMode('top')}
                    className={`font-cozy font-bold text-[10px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                      scoreSortMode === 'top'
                        ? 'bg-[#6F8E65] text-white border-[#526E49]'
                        : 'bg-[#FFFDF8] text-[#6E5D4B] border-[#D4C5B0] hover:bg-white'
                    }`}
                  >
                    🏆 Skor Tertinggi
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoreSortMode('recent')}
                    className={`font-cozy font-bold text-[10px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                      scoreSortMode === 'recent'
                        ? 'bg-[#6F8E65] text-white border-[#526E49]'
                        : 'bg-[#FFFDF8] text-[#6E5D4B] border-[#D4C5B0] hover:bg-white'
                    }`}
                  >
                    🕒 Terbaru
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoreSortMode('hidden')}
                    className={`font-cozy font-bold text-[10px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                      scoreSortMode === 'hidden'
                        ? 'bg-[#B84A42] text-white border-[#8F352E]'
                        : 'bg-[#FFFDF8] text-[#6E5D4B] border-[#D4C5B0] hover:bg-white'
                    }`}
                  >
                    👁️ Disembunyikan ({hiddenIds.length})
                  </button>
                </div>
              </div>

              {!isOwnerGoogleConnected && (
                <div className="bg-[#FFF9E8] border border-[#E5C158] rounded-xl p-2.5 text-[11px] text-[#7A5C28]">
                  Tips: Reset Total langsung mengosongkan peringkat global &amp; lokal dari 0 lewat
                  Epoch Backend. Hubungkan <strong>Google Owner</strong> di tab Status jika ingin
                  menghapus dokumen lama di Firestore secara fisik juga.
                </div>
              )}

              <div className="max-h-72 overflow-y-auto cozy-scroll flex flex-col gap-1.5 pr-1">
                {scoreSortMode === 'hidden' ? (
                  hiddenIds.length === 0 ? (
                    <div className="text-center py-6 text-xs text-[#7D6B58] font-cozy">
                      Tidak ada skor yang disembunyikan saat ini.
                    </div>
                  ) : (
                    hiddenIds.map((id, idx) => {
                      const entry = hiddenEntries[idx];
                      const timeLabel = entry ? formatLeaderboardTimeLabel(entry.updatedAt) : '';
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between gap-2 bg-[#FCE8E6]/50 border border-[#E6A29B] rounded-xl px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="font-cozy font-bold text-xs text-[#4A3F35] truncate flex flex-wrap items-center gap-1.5">
                              <span>{entry ? entry.guardName : id}</span>
                              <span className="text-[10px] font-normal text-[#7D6B58]">
                                ({entry ? 'Cloud • Tersembunyi' : 'ID Tersembunyi'})
                              </span>
                            </div>
                            <div className="text-[10px] text-[#6E5D4B] truncate">
                              {entry
                                ? `Skor: ${entry.bestScore.toLocaleString('id-ID')} • Main ${entry.gamesPlayed}x • Gel. ${entry.bestWave}${timeLabel ? ` • ${timeLabel}` : ''}`
                                : `Doc ID: ${id}`}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleUnhideScore(id, entry?.guardName)}
                            disabled={busyAction}
                            className="bg-[#EAF4E6] hover:bg-[#5E8F55] hover:text-white border border-[#9AC092] text-[#4F8546] font-cozy font-bold text-[11px] px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0"
                          >
                            Tampilkan Lagi
                          </button>
                        </div>
                      );
                    })
                  )
                ) : activeModerationList.length === 0 ? (
                  <div className="text-center py-6 text-xs text-[#7D6B58] font-cozy">
                    Papan skor bersih (mulai dari 0). Belum ada entri skor pemain.
                  </div>
                ) : (
                  activeModerationList.map((entry) => {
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
                        key={entry.id}
                        className="flex items-center justify-between gap-2 bg-[#F4EFE6] border border-[#D4C5B0] rounded-xl px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="font-cozy font-bold text-xs text-[#4A3F35] truncate flex flex-wrap items-center gap-1.5">
                            <span>{entry.guardName}</span>
                            <span className="text-[10px] font-normal text-[#7D6B58]">
                              ({entry.isCloud ? 'Cloud' : 'Lokal'})
                            </span>
                            {deviceLabel && (
                              <span className="text-[9px] font-bold bg-[#FFFDF8] border border-[#D4C5B0] text-[#6E5D4B] px-1.5 py-0.2 rounded-full">
                                {deviceLabel}
                              </span>
                            )}
                            {timeLabel && (
                              <span className="text-[9px] font-semibold text-[#8C6D3B]">
                                • {timeLabel}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#6E5D4B]">
                            Skor Terbaik: <strong>{entry.bestScore.toLocaleString('id-ID')}</strong> •
                            Main {played}x • Menang {wins}x • Kalah {losses}x • Gel. {entry.bestWave}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSingleScore(entry)}
                          disabled={busyAction}
                          className="bg-[#FCE8E6] hover:bg-[#B84A42] hover:text-white border border-[#E6A29B] text-[#B84A42] font-cozy font-bold text-[11px] px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0"
                        >
                          Hapus
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ads' && (
          <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 sm:p-5 flex flex-col gap-4">
            <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
              📢 Kelola Kode Iklan, URL Smartlink &amp; Penempatan
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="text-xs font-bold text-[#5C4D3C]">
                URL Tautan Pintar (Smartlink — wajib https://)
                <input
                  type="url"
                  value={draftConfig.ads.smartLinkUrl}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, smartLinkUrl: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Script URL Social Bar (https://)
                <input
                  type="url"
                  value={draftConfig.ads.socialBarSrc}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, socialBarSrc: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Script URL Native Banner (https://)
                <input
                  type="url"
                  value={draftConfig.ads.nativeBannerSrc}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, nativeBannerSrc: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                ID Kontainer Native Banner
                <input
                  type="text"
                  value={draftConfig.ads.nativeContainerId}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, nativeContainerId: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C] md:col-span-2">
                Script URL Pop-Under (https:// — opsional)
                <input
                  type="url"
                  value={draftConfig.ads.popUnderSrc || DEFAULT_POP_UNDER_SRC}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, popUnderSrc: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-mono"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-[#E5B869] bg-[#FFF8E6] px-3.5 py-2.5 text-xs text-[#6B460B] leading-relaxed">
              <strong>Penting untuk Keamanan &amp; Google AdSense / News:</strong> Pada dashboard
              Adsterra Anda, pastikan filter kampanye <strong>Adult / 18+</strong> dimatikan (pilih{' '}
              <strong>Mainstream / Non-Adult</strong>) agar tampilan Native Banner di bawah setiap
              halaman tetap ramah keluarga dan aman untuk pengajuan AdSense.
            </div>

            <div className="flex flex-col gap-3 pt-1">
              {(
                [
                  {
                    group: 'Global & Area Game',
                    items: [
                      { key: 'enableSocialBar', label: 'Social Bar (Global)' },
                      { key: 'enablePopUnder', label: 'Pop-Under (Menu/Akhir)' },
                      { key: 'enableMenuSmartLink', label: 'Master SmartLink Portal' },
                      { key: 'enableResultNativeBanner', label: 'Native Banner (Akhir Game)' },
                      { key: 'enableResultSmartLink', label: 'SmartLink (Akhir Game)' },
                      { key: 'enableFooterSmartLink', label: 'SmartLink Pojok Bawah (Main)' },
                      { key: 'enableModalSmartLink', label: 'SmartLink Modal Cara & Skor' },
                    ],
                  },
                  {
                    group: 'Beranda',
                    items: [
                      { key: 'enableHeaderSponsorStrip', label: 'Strip Sponsor Atas Header' },
                      { key: 'enableHomeTopBanner', label: 'Banner Atas (Politik)' },
                      { key: 'enableHomeMidBanner', label: 'Banner Tengah (Digital)' },
                      { key: 'enableHomeSidebarSmartLink', label: 'Sidebar SmartLink' },
                      { key: 'enableHomeSidebarGame', label: 'Sidebar Promo Game TerMuWo' },
                      { key: 'enableMenuNativeBanner', label: 'Native Banner Bawah Beranda' },
                    ],
                  },
                  {
                    group: 'Halaman Artikel Berita',
                    items: [
                      { key: 'enableArticleSmartLink', label: 'SmartLink Dalam Artikel' },
                      { key: 'enableArticleGamePromo', label: 'Promo Game Dalam Artikel' },
                      { key: 'enableArticleSidebarSmartLink', label: 'Sidebar SmartLink' },
                      { key: 'enableArticleSidebarGame', label: 'Sidebar Promo Game TerMuWo' },
                      { key: 'enableArticleBottomNative', label: 'Native Banner Bawah Artikel' },
                    ],
                  },
                  {
                    group: 'Halaman Redaksi & Info Legal',
                    items: [
                      { key: 'enableLegalSidebarSmartLink', label: 'Sidebar SmartLink' },
                      { key: 'enableLegalSidebarGame', label: 'Sidebar Promo Game TerMuWo' },
                      { key: 'enableLegalBottomNative', label: 'Native Banner Bawah Halaman' },
                    ],
                  },
                ] as const
              ).map((section) => (
                <div
                  key={section.group}
                  className="bg-[#FAF6EE] border border-[#E2D6C3] rounded-2xl p-3 flex flex-col gap-2"
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E5D4B]">
                    {section.group}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {section.items.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center justify-between gap-2 bg-white border border-[#D4C5B0] rounded-xl px-3 py-2 text-xs font-bold cursor-pointer hover:bg-[#F7F2E8]"
                      >
                        <span>{item.label}</span>
                        <input
                          type="checkbox"
                          checked={draftConfig.ads[item.key]}
                          onChange={(e) =>
                            setDraftConfig({
                              ...draftConfig,
                              ads: { ...draftConfig.ads, [item.key]: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-[#63945B] shrink-0"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <label className="text-xs font-bold text-[#5C4D3C]">
                Kalimat Smartlink Halaman Awal
                <input
                  type="text"
                  value={draftConfig.ads.smartLinkCopyMenu}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, smartLinkCopyMenu: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Kalimat Smartlink Halaman Akhir
                <input
                  type="text"
                  value={draftConfig.ads.smartLinkCopyResult}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, smartLinkCopyResult: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Kalimat Smartlink Footer (Saat Main)
                <input
                  type="text"
                  value={draftConfig.ads.smartLinkCopyFooter}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, smartLinkCopyFooter: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Kalimat Smartlink Saat Game Dijeda
                <input
                  type="text"
                  value={draftConfig.ads.smartLinkCopyPause}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, smartLinkCopyPause: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Kalimat Smartlink Dialog Akhiri Game
                <input
                  type="text"
                  value={draftConfig.ads.smartLinkCopyConfirm}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      ads: { ...draftConfig.ads, smartLinkCopyConfirm: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                Label Banner Awal / Akhir
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <input
                    type="text"
                    value={draftConfig.ads.nativeBannerLabelMenu}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        ads: { ...draftConfig.ads, nativeBannerLabelMenu: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                  />
                  <input
                    type="text"
                    value={draftConfig.ads.nativeBannerLabelResult}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        ads: { ...draftConfig.ads, nativeBannerLabelResult: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                  />
                </div>
              </label>
            </div>

            {/* Banner SmartLink Berilustrasi (Responsif) */}
            <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3.5 flex flex-col gap-3 mt-1">
              <div>
                <h3 className="font-cozy font-bold text-sm text-[#4A3F35]">
                  🎨 Banner SmartLink Berilustrasi (Responsif)
                </h3>
                <p className="text-[11px] text-[#6E5D4B] mt-0.5">
                  Tampilan visual untuk slot sponsor SmartLink (beranda, dalam artikel, dan sidebar 300×250) agar menarik diklik di desktop, tablet, dan HP.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="text-xs font-bold text-[#5C4D3C]">
                  Judul Banner SmartLink
                  <input
                    type="text"
                    id="ads-smartlink-banner-headline"
                    value={draftConfig.ads.smartLinkBannerHeadline}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        ads: { ...draftConfig.ads, smartLinkBannerHeadline: e.target.value },
                      })
                    }
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                  />
                </label>
                <label className="text-xs font-bold text-[#5C4D3C]">
                  Teks Tombol CTA
                  <input
                    type="text"
                    id="ads-smartlink-banner-cta"
                    value={draftConfig.ads.smartLinkBannerCta}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        ads: { ...draftConfig.ads, smartLinkBannerCta: e.target.value },
                      })
                    }
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                  />
                </label>
                <label className="text-xs font-bold text-[#5C4D3C] md:col-span-2">
                  Sub-teks Banner SmartLink
                  <input
                    type="text"
                    id="ads-smartlink-banner-subcopy"
                    value={draftConfig.ads.smartLinkBannerSubcopy}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        ads: { ...draftConfig.ads, smartLinkBannerSubcopy: e.target.value },
                      })
                    }
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                  />
                </label>
                <label className="text-xs font-bold text-[#5C4D3C] md:col-span-2">
                  Tema Visual Ilustrasi
                  <select
                    id="ads-smartlink-banner-theme"
                    value={draftConfig.ads.smartLinkBannerTheme}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        ads: {
                          ...draftConfig.ads,
                          smartLinkBannerTheme: e.target.value as
                            | 'emerald_editorial'
                            | 'gold_highlight'
                            | 'clean_minimal',
                        },
                      })
                    }
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                  >
                    <option value="emerald_editorial">Emerald Nusantara (Editorial Mewah + Emas)</option>
                    <option value="gold_highlight">Gold Highlight (Aksen Emas Hangat)</option>
                    <option value="clean_minimal">Clean Minimal (Putih Kertas Netral)</option>
                  </select>
                </label>
              </div>
              <div className="pt-1">
                <div className="text-[11px] font-bold text-[#6E5D4B] mb-1.5">
                  Pratinjau Langsung Banner Lebar:
                </div>
                <EditorialBannerAd
                  variant="leaderboard"
                  placement="admin_preview"
                  ads={{ ...draftConfig.ads, enableMenuSmartLink: true }}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'branding' && (
          <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
            <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
              🎨 Nama Game, Deskripsi &amp; Teks Tombol
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="text-xs font-bold text-[#5C4D3C]">
                Nama Halaman Depan (Domain)
                <input
                  type="text"
                  id="admin-branding-title"
                  value={draftConfig.branding.gameTitle}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      branding: { ...draftConfig.branding, gameTitle: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Nama di Halaman Game (HUD)
                <input
                  type="text"
                  id="admin-branding-hud-title"
                  value={draftConfig.branding.hudTitle}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      branding: { ...draftConfig.branding, hudTitle: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Nama Halaman Akhir &amp; Install
                <input
                  type="text"
                  id="admin-branding-short-title"
                  value={draftConfig.branding.shortTitle}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      branding: { ...draftConfig.branding, shortTitle: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Badge Info Gelombang
                <input
                  type="text"
                  value={draftConfig.branding.heroBadgeText}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      branding: { ...draftConfig.branding, heroBadgeText: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Teks Tombol Mulai
                <input
                  type="text"
                  value={draftConfig.branding.startButtonText}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      branding: { ...draftConfig.branding, startButtonText: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Catatan Cloud Bawah Menu
                <input
                  type="text"
                  value={draftConfig.branding.cloudBannerNote}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      branding: { ...draftConfig.branding, cloudBannerNote: e.target.value },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
                />
              </label>
            </div>
            <label className="text-xs font-bold text-[#5C4D3C]">
              Deskripsi Utama Halaman Awal
              <textarea
                rows={3}
                value={draftConfig.branding.heroDescription}
                onChange={(e) =>
                  setDraftConfig({
                    ...draftConfig,
                    branding: { ...draftConfig.branding, heroDescription: e.target.value },
                  })
                }
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
              />
            </label>
          </div>
        )}

        {activeTab === 'gameplay' && (
          <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                ⚖️ Keseimbangan Permainan, Gelombang &amp; Harga Pasukan
              </h2>
              <button
                type="button"
                onClick={() =>
                  setDraftConfig({
                    ...draftConfig,
                    gameplay: { ...DEFAULT_RUNTIME_CONFIG.gameplay },
                  })
                }
                className="text-xs font-bold text-[#8C6D3B] hover:underline cursor-pointer"
              >
                ↺ Kembalikan Balance Standar
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="text-xs font-bold text-[#5C4D3C]">
                🌾 Beras Awal (50–1000)
                <input
                  type="number"
                  min={50}
                  max={1000}
                  value={draftConfig.gameplay.initialSun}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, initialSun: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🌊 Total Gelombang (5–25)
                <input
                  type="number"
                  min={5}
                  max={25}
                  value={draftConfig.gameplay.maxWaves}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, maxWaves: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                ⏳ Persiapan Awal (detik)
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={draftConfig.gameplay.prepDuration}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, prepDuration: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                ⏸️ Jeda Pasca Raja (detik)
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={draftConfig.gameplay.interWavePrep}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, interWavePrep: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🐸 Skala HP Kodok (0.5–2.5x)
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={2.5}
                  value={draftConfig.gameplay.enemyHpScale}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, enemyHpScale: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                ⚡ Skala Kecepatan Kodok (0.5–2.5x)
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={2.5}
                  value={draftConfig.gameplay.enemySpeedScale}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: {
                        ...draftConfig.gameplay,
                        enemySpeedScale: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>
            </div>

            <div className="border-t border-[#EAE0D2] pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="text-xs font-bold text-[#5C4D3C]">
                🌾 Biaya Padi MBG
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={draftConfig.gameplay.sunflowerCost}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, sunflowerCost: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                🌴 Biaya Sawit Kopdes
                <input
                  type="number"
                  min={25}
                  max={500}
                  value={draftConfig.gameplay.peashooterCost}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: {
                        ...draftConfig.gameplay,
                        peashooterCost: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                🦅 Biaya Garuda Danantara
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={draftConfig.gameplay.wallnutCost}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, wallnutCost: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                🦅 HP Garuda Danantara
                <input
                  type="number"
                  min={100}
                  max={2500}
                  value={draftConfig.gameplay.wallnutHp}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, wallnutHp: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                💣 Biaya Pengebom
                <input
                  type="number"
                  min={25}
                  max={500}
                  value={draftConfig.gameplay.bombCost}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, bombCost: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                ⛏️ Biaya Sekop
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={draftConfig.gameplay.shovelCost}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, shovelCost: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🌾 HP Padi MBG
                <input
                  type="number"
                  min={50}
                  max={1000}
                  value={draftConfig.gameplay.sunflowerHp}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, sunflowerHp: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🌾 Interval Beras MBG (detik)
                <input
                  type="number"
                  step={0.5}
                  min={3}
                  max={20}
                  value={draftConfig.gameplay.sunflowerInterval}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: {
                        ...draftConfig.gameplay,
                        sunflowerInterval: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🌴 HP Sawit Kopdes
                <input
                  type="number"
                  min={50}
                  max={1000}
                  value={draftConfig.gameplay.peashooterHp}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, peashooterHp: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🌴 Interval Tembak Kopdes (detik)
                <input
                  type="number"
                  step={0.05}
                  min={0.5}
                  max={4}
                  value={draftConfig.gameplay.peashooterInterval}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: {
                        ...draftConfig.gameplay,
                        peashooterInterval: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🎯 Damage Buah Sawit (10–120)
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={draftConfig.gameplay.peashooterDamage}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: {
                        ...draftConfig.gameplay,
                        peashooterDamage: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                💣 Damage Ledakan Pengebom
                <input
                  type="number"
                  min={150}
                  max={1000}
                  value={draftConfig.gameplay.bombDamage}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, bombDamage: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                ⏱️ Sekring Pengebom (detik)
                <input
                  type="number"
                  step={0.05}
                  min={0.3}
                  max={3}
                  value={draftConfig.gameplay.bombFuse}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, bombFuse: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🍚 Energi per Butir Beras
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={draftConfig.gameplay.sunEnergyValue}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, sunEnergyValue: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                ⭐ Poin per Butir Beras
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={draftConfig.gameplay.sunScoreValue}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, sunScoreValue: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🛡️ Batas Poin Beras / Wave
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={draftConfig.gameplay.maxSunPointsPerWave}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: {
                        ...draftConfig.gameplay,
                        maxSunPointsPerWave: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>

              <label className="text-xs font-bold text-[#5C4D3C]">
                🐎 Kecepatan Kuda Prabowo
                <input
                  type="number"
                  step={0.1}
                  min={1}
                  max={6}
                  value={draftConfig.gameplay.mowerColsPerSec}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      gameplay: { ...draftConfig.gameplay, mowerColsPerSec: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs font-bold"
                />
              </label>
            </div>

            <div className="border-t border-[#EAE0D2] pt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {(
                [
                  { key: 'defaultAutoSun', label: 'Default Auto Beras Aktif' },
                  { key: 'defaultBgmEnabled', label: 'Default Musik (BGM) Aktif' },
                  { key: 'defaultSfxEnabled', label: 'Default Efek Suara (SFX) Aktif' },
                  { key: 'enableSharePoster', label: 'Tampilkan Generator Poster Hasil' },
                ] as const
              ).map((pref) => (
                <label
                  key={pref.key}
                  className="flex items-center justify-between gap-2 bg-[#F4EFE6] border border-[#D4C5B0] rounded-xl px-3 py-2 text-xs font-bold cursor-pointer"
                >
                  <span>{pref.label}</span>
                  <input
                    type="checkbox"
                    checked={draftConfig.gameplay[pref.key]}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        gameplay: { ...draftConfig.gameplay, [pref.key]: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-[#63945B]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'news' && (
          <AdminNewsTab
            authToken={authToken}
            isOwnerGoogleConnected={isOwnerGoogleConnected}
            onConnectGoogleAdmin={handleConnectGoogleAdmin}
            onToast={showToast}
          />
        )}

        {activeTab === 'security' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <form
              onSubmit={handleResetPasswordWithCurrent}
              className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 flex flex-col gap-3"
            >
              <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                🔑 Ganti / Reset Password Admin
              </h2>
              <p className="text-xs text-[#6E5D4B]">
                Password baru langsung disimpan sebagai hash <code>scrypt</code> + salt acak di
                backend.
              </p>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Password Baru (min. 6 karakter)
                <input
                  type="password"
                  value={resetNewPwd}
                  onChange={(e) => setResetNewPwd(e.target.value)}
                  required
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm"
                />
              </label>
              <label className="text-xs font-bold text-[#5C4D3C]">
                Konfirmasi Password Baru
                <input
                  type="password"
                  value={resetConfirmPwd}
                  onChange={(e) => setResetConfirmPwd(e.target.value)}
                  required
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm"
                />
              </label>
              {authError && (
                <div className="text-xs font-bold text-[#B84A42] bg-[#FCE8E6] px-3 py-2 rounded-xl">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="btn-cozy font-cozy font-bold text-xs py-2.5 rounded-xl cursor-pointer"
              >
                {authBusy ? 'Memperbarui...' : '🔄 Simpan Password Baru'}
              </button>
            </form>

            <div className="bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 flex flex-col gap-3">
              <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
                ☁️ Otorisasi Cloud Pemilik
              </h2>
              <p className="text-xs text-[#6E5D4B] leading-relaxed">
                Akun Google <strong>latiefix@gmail.com</strong> digunakan oleh aturan Firestore untuk
                izin hapus dokumen papan skor &amp; sinkronisasi konfigurasi lintas perangkat.
              </p>
              <div className="bg-[#F4EFE6] border border-[#D4C5B0] rounded-2xl p-3 text-xs">
                Status:{' '}
                <strong className={isOwnerGoogleConnected ? 'text-[#4F8546]' : 'text-[#8C6D3B]'}>
                  {isOwnerGoogleConnected
                    ? `Terhubung sebagai ${googleUser?.email}`
                    : 'Belum terhubung'}
                </strong>
              </div>
              {isOwnerGoogleConnected ? (
                <button
                  type="button"
                  onClick={() => void signOutAdminGoogle()}
                  className="bg-[#FCE8E6] border border-[#E6A29B] text-[#B84A42] font-cozy font-bold text-xs py-2 rounded-xl cursor-pointer"
                >
                  Putuskan Sesi Google Admin
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleConnectGoogleAdmin()}
                  className="btn-cozy font-cozy font-bold text-xs py-2.5 rounded-xl cursor-pointer"
                >
                  🔐 Hubungkan Google Admin (latiefix@gmail.com)
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
