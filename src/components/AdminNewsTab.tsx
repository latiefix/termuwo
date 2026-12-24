import React, { useEffect, useState } from 'react';
import {
  deleteArticleFromCloud,
  fetchAllArticlesForAdmin,
  saveArticleToCloud,
} from '../firebase';
import {
  ARTICLE_CATEGORIES,
  ARTICLE_CATEGORY_LABEL,
  DEFAULT_ARTICLE_COVER,
  buildArticleShareUrl,
  estimateReadMinutes,
  formatArticleDateIndo,
  sanitizeArticleCoverUrl,
  slugifyArticleTitle,
  validateArticleDraft,
  type ArticleCategory,
  type ArticleRecord,
  type ArticleStatus,
} from '../game/articles';
import { CURATED_SEED_ARTICLES } from '../game/seedArticles';
import { AutoNewsControlPanel } from './AutoNewsControlPanel';

interface AdminNewsTabProps {
  authToken: string;
  isOwnerGoogleConnected: boolean;
  onConnectGoogleAdmin: () => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

interface DraftFormState {
  slug: string;
  slugTouched: boolean;
  title: string;
  summary: string;
  body: string;
  category: ArticleCategory;
  status: ArticleStatus;
  coverImageUrl: string;
  sourceName: string;
  sourceUrl: string;
  isEditing: boolean;
  existingPublishedAtMs?: number;
}

const EMPTY_FORM: DraftFormState = {
  slug: '',
  slugTouched: false,
  title: '',
  summary: '',
  body: '',
  category: 'kabar',
  status: 'published',
  coverImageUrl: DEFAULT_ARTICLE_COVER,
  sourceName: '',
  sourceUrl: '',
  isEditing: false,
};

export const AdminNewsTab: React.FC<AdminNewsTabProps> = ({
  authToken,
  isOwnerGoogleConnected,
  onConnectGoogleAdmin,
  onToast,
}) => {
  const [articles, setArticles] = useState<ArticleRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<DraftFormState>(EMPTY_FORM);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string>('');
  const [loadError, setLoadError] = useState('');

  const loadArticles = async () => {
    if (!isOwnerGoogleConnected) return;
    setLoading(true);
    setLoadError('');
    try {
      const list = await fetchAllArticlesForAdmin(100);
      setArticles(list);
    } catch {
      setLoadError('Gagal memuat daftar berita dari Cloud Firestore.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOwnerGoogleConnected) {
      void loadArticles();
    }
  }, [isOwnerGoogleConnected]);

  const handleTitleChange = (val: string) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: prev.isEditing || prev.slugTouched ? prev.slug : slugifyArticleTitle(val),
    }));
  };

  const handleEditArticle = (article: ArticleRecord) => {
    setForm({
      slug: article.slug,
      slugTouched: true,
      title: article.title,
      summary: article.summary,
      body: article.body,
      category: article.category,
      status: article.status,
      coverImageUrl: article.coverImageUrl || DEFAULT_ARTICLE_COVER,
      sourceName: article.sourceName || '',
      sourceUrl: article.sourceUrl || '',
      isEditing: true,
      existingPublishedAtMs: article.publishedAtMs,
    });
    setConfirmDeleteSlug('');
  };

  const handleResetForm = () => {
    setForm(EMPTY_FORM);
    setConfirmDeleteSlug('');
  };

  const handleSubmit = async (e: React.FormEvent, overrideStatus?: ArticleStatus) => {
    e.preventDefault();
    if (!isOwnerGoogleConnected) {
      onToast('err', 'Hubungkan akun Google pemilik (latiefix@gmail.com) terlebih dahulu.');
      return;
    }

    const nextStatus = overrideStatus ?? form.status;
    const check = validateArticleDraft({
      slug: form.slug,
      title: form.title,
      summary: form.summary,
      body: form.body,
      category: form.category,
      status: nextStatus,
      coverImageUrl: form.coverImageUrl,
      sourceName: form.sourceName,
      sourceUrl: form.sourceUrl,
    });

    if (!check.valid || !check.normalized) {
      onToast('err', check.error || 'Periksa kembali isi artikel.');
      return;
    }

    setBusy(true);
    try {
      const saved = await saveArticleToCloud({
        ...check.normalized,
        isEditing: form.isEditing,
        existingPublishedAtMs: form.existingPublishedAtMs,
      });
      onToast(
        'ok',
        saved.status === 'published'
          ? `Artikel "${saved.title}" berhasil diterbitkan & siap dibagikan!`
          : `Draft "${saved.title}" berhasil disimpan.`
      );
      await loadArticles();
      setForm({
        slug: saved.slug,
        slugTouched: true,
        title: saved.title,
        summary: saved.summary,
        body: saved.body,
        category: saved.category,
        status: saved.status,
        coverImageUrl: saved.coverImageUrl,
        sourceName: saved.sourceName || '',
        sourceUrl: saved.sourceUrl || '',
        isEditing: true,
        existingPublishedAtMs: saved.publishedAtMs,
      });
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Gagal menyimpan artikel.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (article: ArticleRecord) => {
    if (!isOwnerGoogleConnected) return;
    setBusy(true);
    const nextStatus: ArticleStatus = article.status === 'published' ? 'draft' : 'published';
    try {
      await saveArticleToCloud({
        slug: article.slug,
        title: article.title,
        summary: article.summary,
        body: article.body,
        category: article.category,
        status: nextStatus,
        coverImageUrl: article.coverImageUrl,
        sourceName: article.sourceName,
        sourceUrl: article.sourceUrl,
        isEditing: true,
        existingPublishedAtMs: nextStatus === 'published' ? Date.now() : article.publishedAtMs,
      });
      onToast(
        'ok',
        nextStatus === 'published'
          ? `"${article.title}" kini tampil di halaman depan.`
          : `"${article.title}" dikembalikan ke draft.`
      );
      await loadArticles();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Gagal mengubah status artikel.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (slug: string, title: string) => {
    if (!isOwnerGoogleConnected) return;
    setBusy(true);
    try {
      await deleteArticleFromCloud(slug);
      setConfirmDeleteSlug('');
      if (form.slug === slug) {
        setForm(EMPTY_FORM);
      }
      onToast('ok', `Artikel "${title}" dihapus.`);
      await loadArticles();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Gagal menghapus artikel.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyShareLink = async (slug: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://termuwo.app';
    const url = buildArticleShareUrl(origin, slug);
    try {
      await navigator.clipboard.writeText(url);
      onToast('ok', `Tautan artikel disalin: ${url}`);
    } catch {
      onToast('ok', `Tautan siap dibagikan: ${url}`);
    }
  };

  const previewCover = sanitizeArticleCoverUrl(form.coverImageUrl);
  const sharePreviewUrl =
    typeof window !== 'undefined'
      ? buildArticleShareUrl(window.location.origin, form.slug || 'judul-artikel')
      : buildArticleShareUrl('https://termuwo.app', form.slug || 'judul-artikel');

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-[#FFFDF8] border border-[#D4C5B0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-cozy font-bold text-base text-[#4A3F35]">
            📰 Kelola Berita &amp; Artikel TerMuWo
          </h2>
          <p className="text-[11px] text-[#6E5D4B] leading-relaxed mt-0.5 max-w-2xl">
            Tulis artikel orisinal, panduan strategi, atau rangkuman berita dengan link sumber{' '}
            <code>https://</code>. Hindari salinan penuh berita berhak cipta atau kutipan fiktif.
            Setiap artikel terbit punya halaman khusus <code>/berita/slug</code> dengan gambar WebP
            ringan (disarankan ber-watermark <strong>TerMuWo News</strong>) serta fitur{' '}
            <strong>Dengarkan Berita</strong> dan tombol share link ke WhatsApp, Facebook, X,
            Threads, Telegram, Pinterest, dan LinkedIn.
          </p>
          <p className="text-[11px] text-[#5C4D3C] bg-[#F4EFE6] border border-[#E2D5C2] rounded-xl px-2.5 py-1.5 mt-2 max-w-3xl">
            <strong>Cakupan Redaksi:</strong> Semua kabar resmi &amp; sorotan viral dari pemerintah
            maupun oposisi (kebijakan, drama, kasus), terbagi ke rubrik <strong>Politik</strong>,{' '}
            <strong>Hukum &amp; KPK</strong> (termasuk penindakan siber Komdigi),{' '}
            <strong>Ekonomi</strong>, <strong>Pendidikan</strong> (PPG, sertifikasi guru, kampus),{' '}
            <strong>ASN &amp; Seleksi</strong> (CPNS, PPPK, Kedinasan, SPPI BGN, Pendamping Desa,
            PKH, TKSK, Mitra BPS, Petugas Haji, KPPS, BUMN), dan <strong>Cek Fakta</strong>.
            <strong>Aturan tetap:</strong> wajib tulis ulang penuh (<em>rewrite</em>) setiap
            berita agar bebas <em>duplicate content</em> di Google &amp; Bing. Idealnya{' '}
            <strong>4–6 artikel unik/hari</strong> tanpa mengulang topik yang sama.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadArticles()}
          disabled={loading || !isOwnerGoogleConnected}
          className="bg-[#F4EFE6] hover:bg-white border border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer disabled:opacity-50"
        >
          {loading ? 'Memuat...' : '🔄 Muat Ulang'}
        </button>
      </div>

      <AutoNewsControlPanel
        authToken={authToken}
        isOwnerGoogleConnected={isOwnerGoogleConnected}
        onArticlesSynced={loadArticles}
        onToast={onToast}
      />

      {!isOwnerGoogleConnected && (
        <div className="bg-[#FFF8E6] border-2 border-[#E5C158] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#6B4A10] leading-relaxed max-w-xl">
            <strong>Hubungkan Google Pemilik dulu:</strong> Penyimpanan berita ke Cloud Firestore
            dikunci hanya untuk akun terverifikasi <strong>latiefix@gmail.com</strong>.
          </div>
          <button
            type="button"
            onClick={() => void onConnectGoogleAdmin()}
            className="btn-cozy font-cozy font-bold text-xs px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
          >
            🔐 Hubungkan Google Admin
          </button>
        </div>
      )}

      {loadError && (
        <div className="bg-[#FCE8E6] border border-[#F0B4AE] text-[#B84A42] rounded-2xl px-4 py-2.5 text-xs font-bold">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Form Editor */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-7 bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E6DAC9]">
            <h3 className="font-cozy font-bold text-sm text-[#4A3F35]">
              {form.isEditing ? `✏️ Edit Artikel: ${form.slug}` : '➕ Tulis Artikel Baru'}
            </h3>
            {form.isEditing && (
              <button
                type="button"
                onClick={handleResetForm}
                className="text-xs font-bold text-[#7A5C28] hover:underline cursor-pointer"
              >
                + Buat Baru
              </button>
            )}
          </div>

          <label className="text-xs font-bold text-[#5C4D3C]">
            Judul Artikel <span className="text-[#B84A42]">*</span>
            <input
              type="text"
              maxLength={120}
              value={form.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Contoh: Update Strategi Melawan Raja Termul Fase 3"
              required
              className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] focus:border-[#63945B] focus:outline-none text-sm font-semibold"
            />
            <span className="text-[10px] font-normal text-[#8C7A68]">
              {form.title.length}/120 karakter
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-bold text-[#5C4D3C]">
              Slug URL {form.isEditing ? '(terkunci)' : '(otomatis)'}
              <input
                type="text"
                maxLength={80}
                value={form.slug}
                disabled={form.isEditing}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    slugTouched: true,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                  }))
                }
                placeholder="judul-artikel-singkat"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white disabled:bg-[#F2ECE2] border border-[#D4C5B0] text-xs font-mono"
              />
            </label>

            <label className="text-xs font-bold text-[#5C4D3C]">
              Kategori
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    category: e.target.value as ArticleCategory,
                  }))
                }
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-sm font-semibold"
              >
                {ARTICLE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="text-xs font-bold text-[#5C4D3C]">
            Ringkasan Singkat (tampil di kartu &amp; preview WA/FB/X){' '}
            <span className="text-[#B84A42]">*</span>
            <textarea
              rows={2}
              maxLength={280}
              value={form.summary}
              onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
              placeholder="Ringkasan menarik 1–2 kalimat agar pembaca penasaran membuka artikel..."
              required
              className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] focus:border-[#63945B] focus:outline-none text-xs leading-relaxed"
            />
            <span className="text-[10px] font-normal text-[#8C7A68]">
              {form.summary.length}/280 karakter
            </span>
          </label>

          <label className="text-xs font-bold text-[#5C4D3C]">
            Isi Artikel (pisahkan paragraf dengan Enter 2×) <span className="text-[#B84A42]">*</span>
            <textarea
              rows={8}
              maxLength={12000}
              value={form.body}
              onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
              placeholder={'Tulis paragraf pembuka di sini...\n\nTulis paragraf lanjutan atau rangkuman berita di sini...'}
              required
              className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] focus:border-[#63945B] focus:outline-none text-xs leading-relaxed"
            />
            <span className="text-[10px] font-normal text-[#8C7A68]">
              {form.body.length.toLocaleString('id-ID')}/12.000 karakter · Estimasi baca{' '}
              {estimateReadMinutes(form.body)} mnt
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-bold text-[#5C4D3C]">
              Nama Sumber (opsional)
              <input
                type="text"
                maxLength={60}
                value={form.sourceName}
                onChange={(e) => setForm((prev) => ({ ...prev, sourceName: e.target.value }))}
                placeholder="Mis. Kompas / Antara / Tim TerMuWo"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
              />
            </label>

            <label className="text-xs font-bold text-[#5C4D3C]">
              URL Sumber https:// (opsional)
              <input
                type="url"
                maxLength={300}
                value={form.sourceUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                placeholder="https://..."
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <label className="sm:col-span-8 text-xs font-bold text-[#5C4D3C]">
              Gambar Sampul (default <code>/og-banner.webp</code>, disarankan <code>.webp</code>)
              <input
                type="text"
                maxLength={300}
                value={form.coverImageUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))}
                placeholder="/articles/nama-artikel.webp atau https://..."
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#D4C5B0] text-xs"
              />
            </label>
            <div className="sm:col-span-4">
              <div className="w-full aspect-[1200/630] rounded-xl overflow-hidden border border-[#D4C5B0] bg-[#1E4126]">
                <img
                  src={previewCover}
                  alt="Preview sampul"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="bg-[#F4EFE6] border border-[#E0D4C3] rounded-xl px-3 py-2 text-[11px] text-[#6E5D4B] truncate">
            Link share: <span className="font-mono text-[#2F5B2A]">{sharePreviewUrl}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy || !isOwnerGoogleConnected}
              onClick={() => setForm((prev) => ({ ...prev, status: 'published' }))}
              className="btn-cozy font-cozy font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer disabled:opacity-50"
            >
              {busy
                ? 'Menyimpan...'
                : form.isEditing
                ? '💾 Simpan & Terbitkan'
                : '🚀 Terbitkan Artikel'}
            </button>
            <button
              type="button"
              disabled={busy || !isOwnerGoogleConnected}
              onClick={(e) => void handleSubmit(e, 'draft')}
              className="bg-[#FFFDF8] hover:bg-white border border-[#D4C5B0] text-[#5C4D3C] font-cozy font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer disabled:opacity-50"
            >
              📝 Simpan Draft
            </button>
            {form.isEditing && (
              <button
                type="button"
                onClick={handleResetForm}
                className="text-xs font-bold text-[#8C7A68] hover:text-[#4A3F35] px-2 py-2 cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>
        </form>

        {/* Daftar Artikel */}
        <div className="lg:col-span-5 bg-[#FFFDF8] border-2 border-[#D4C5B0] rounded-3xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#E6DAC9]">
            <h3 className="font-cozy font-bold text-sm text-[#4A3F35]">
              Daftar Artikel ({articles.length})
            </h3>
          </div>

          {!isOwnerGoogleConnected ? (
            <div className="py-8 text-center text-xs text-[#8C7A68]">
              Hubungkan Google Admin untuk melihat &amp; mengelola artikel Cloud.
            </div>
          ) : loading && articles.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#8C7A68]">Memuat artikel...</div>
          ) : articles.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#8C7A68] leading-relaxed">
              Belum ada artikel. Tulis artikel pertamamu di formulir sebelah kiri, lalu terbitkan
              untuk dibagikan ke WhatsApp &amp; media sosial.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-[680px] overflow-y-auto cozy-scroll pr-1">
              {articles.map((article) => (
                <div
                  key={article.slug}
                  className="bg-[#F9F5EE] border border-[#DFD2C0] rounded-2xl p-3 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-md ${
                            article.status === 'published'
                              ? 'bg-[#E5F2DF] text-[#2F6A28]'
                              : 'bg-[#EDE6DA] text-[#7D6B58]'
                          }`}
                        >
                          {article.status === 'published' ? 'TERBIT' : 'DRAFT'}
                        </span>
                        <span className="text-[#8C7A68]">
                          {ARTICLE_CATEGORY_LABEL[article.category]}
                        </span>
                        <span className="text-[#A08E7A]">
                          · {formatArticleDateIndo(article.publishedAtMs)}
                        </span>
                      </div>
                      <h4 className="font-cozy font-bold text-xs text-[#4A3F35] leading-snug line-clamp-2">
                        {article.title}
                      </h4>
                      <div className="text-[10px] font-mono text-[#8C7A68] truncate mt-0.5">
                        /berita/{article.slug}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6DAC9]">
                    <button
                      type="button"
                      onClick={() => handleEditArticle(article)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border border-[#D4C5B0] text-[#4A3F35] hover:bg-[#F4EFE6] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleStatus(article)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border border-[#D4C5B0] text-[#2F6A28] hover:bg-[#E5F2DF] cursor-pointer disabled:opacity-50"
                    >
                      {article.status === 'published' ? 'Ke Draft' : 'Terbitkan'}
                    </button>
                    {article.status === 'published' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCopyShareLink(article.slug)}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#FFF8E6] border border-[#E5C158] text-[#7A5C28] hover:bg-[#FFF0C7] cursor-pointer"
                        >
                          Salin Link
                        </button>
                        <a
                          href={`/berita/${encodeURIComponent(article.slug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border border-[#D4C5B0] text-[#1D4E7A] hover:underline no-underline"
                        >
                          Lihat ↗
                        </a>
                      </>
                    )}

                    {confirmDeleteSlug === article.slug ? (
                      <div className="flex items-center gap-1 ml-auto">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDelete(article.slug, article.title)}
                          className="text-[10px] font-bold px-2 py-1 rounded-lg bg-[#B84A42] text-white cursor-pointer"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlug('')}
                          className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white border border-[#D4C5B0] text-[#5C4D3C] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSlug(article.slug)}
                        className="text-[11px] font-bold px-2 py-1 rounded-lg text-[#B84A42] hover:bg-[#FCE8E6] ml-auto cursor-pointer"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Artikel Kurasi Bawaan (bisa dimuat ke editor untuk disunting & disimpan ke Cloud) */}
          <div className="mt-2 pt-3 border-t border-[#E6DAC9] flex flex-col gap-2">
            <div className="text-[11px] font-cozy font-bold text-[#6E5D4B]">
              Artikel Bawaan Siap Tayang ({CURATED_SEED_ARTICLES.length})
            </div>
            <div className="flex flex-col gap-1.5">
              {CURATED_SEED_ARTICLES.map((seed) => {
                const alreadyInCloud = articles.some((a) => a.slug === seed.slug);
                return (
                  <div
                    key={seed.slug}
                    className="flex items-center justify-between gap-2 bg-[#F4EFE6] border border-[#DFD2C0] rounded-xl px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-[#4A3F35] truncate">
                        {seed.title}
                      </div>
                      <div className="text-[10px] text-[#7D6B58]">
                        {seed.sourceName} · {alreadyInCloud ? 'Tersimpan di Cloud' : 'Bawaan lokal'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          slug: seed.slug,
                          slugTouched: true,
                          title: seed.title,
                          summary: seed.summary,
                          body: seed.body,
                          category: seed.category,
                          status: 'published',
                          coverImageUrl: seed.coverImageUrl,
                          sourceName: seed.sourceName || '',
                          sourceUrl: seed.sourceUrl || '',
                          isEditing: alreadyInCloud,
                          existingPublishedAtMs: seed.publishedAtMs,
                        })
                      }
                      className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white border border-[#D4C5B0] text-[#246A34] hover:bg-[#E5F2DF] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {alreadyInCloud ? 'Edit' : 'Muat'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
