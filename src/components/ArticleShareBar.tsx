import React, { useState } from 'react';
import {
  ARTICLE_SHARE_CTA,
  buildArticleShareIntentUrl,
  buildArticleShareMessage,
  resolveArticleOgImageUrl,
  sanitizeArticleCoverUrl,
  type ArticleRecord,
  type ArticleSharePlatform,
} from '../game/articles';

interface ArticleShareBarProps {
  article: ArticleRecord;
  siteShortName?: string;
  compact?: boolean;
}

function getShareHref(article: ArticleRecord, target: ArticleSharePlatform): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://termuwo.app';
  return buildArticleShareIntentUrl(article, origin, target);
}

async function fetchCoverAsFile(article: ArticleRecord): Promise<File | null> {
  if (typeof window === 'undefined' || typeof File === 'undefined') return null;
  const origin = window.location.origin;
  const preferredUrl = resolveArticleOgImageUrl(article.coverImageUrl, origin);
  const fallbackUrl = sanitizeArticleCoverUrl(article.coverImageUrl);
  const candidates = Array.from(new Set([preferredUrl, fallbackUrl]));

  for (const imgUrl of candidates) {
    try {
      const resp = await fetch(imgUrl, { mode: 'cors' });
      if (!resp.ok) continue;
      const blob = await resp.blob();
      if (!blob || blob.size === 0) continue;
      const isWebp = blob.type === 'image/webp' || /\.webp(?:\?|$)/i.test(imgUrl);
      const ext = isWebp ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
      const mime = isWebp ? 'image/webp' : blob.type || 'image/jpeg';
      return new File([blob], `${article.slug}.${ext}`, { type: mime });
    } catch {
      // Coba kandidat berikutnya
    }
  }
  return null;
}

export const ArticleShareBar: React.FC<ArticleShareBarProps> = ({
  article,
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [sharingImage, setSharingImage] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://termuwo.app';
  const shareMessage = buildArticleShareMessage(article, origin);
  const titleOnly = article.title.trim();

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopied(true);
      setShareStatus('Judul + ajakan "Baca selengkapnya →" & link disalin.');
      window.setTimeout(() => {
        setCopied(false);
        setShareStatus('');
      }, 2800);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleShareWithImage = async () => {
    if (sharingImage) return;
    setSharingImage(true);
    setShareStatus('');
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const imageFile = await fetchCoverAsFile(article);
        if (
          imageFile &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [imageFile] })
        ) {
          await navigator.share({
            files: [imageFile],
            title: titleOnly,
            text: shareMessage,
          });
          setShareStatus('Dibagikan bersama gambar.');
          return;
        }
        await navigator.share({
          title: titleOnly,
          text: shareMessage,
        });
        setShareStatus('Tautan dibagikan.');
        return;
      }

      // Fallback browser desktop: salin judul + CTA "Baca selengkapnya →" + link
      await navigator.clipboard.writeText(shareMessage);
      setCopied(true);
      setShareStatus('Judul + "Baca selengkapnya →" & link disalin.');
      window.setTimeout(() => {
        setCopied(false);
        setShareStatus('');
      }, 3600);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(shareMessage);
        setCopied(true);
        setShareStatus('Judul + link disalin.');
        window.setTimeout(() => {
          setCopied(false);
          setShareStatus('');
        }, 2800);
      } catch {
        setShareStatus('Gagal membagikan otomatis.');
      }
    } finally {
      setSharingImage(false);
    }
  };

  const handleDownloadCover = async () => {
    const file = await fetchCoverAsFile(article);
    if (!file || typeof URL === 'undefined') return;
    const objUrl = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objUrl);
    setShareStatus('Gambar artikel diunduh.');
    window.setTimeout(() => setShareStatus(''), 2600);
  };

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleShareWithImage()}
          aria-label={`Bagikan "${article.title}" dengan gambar`}
          title="Bagikan langsung beserta gambar (HP/browser didukung)"
          className="text-[11px] font-semibold px-2 py-1 rounded bg-[#1B4332] text-white hover:bg-[#143326] transition-colors cursor-pointer whitespace-nowrap"
        >
          {sharingImage ? '...' : 'Share'}
        </button>
        <a
          href={getShareHref(article, 'wa')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Bagikan "${article.title}" ke WhatsApp`}
          className="text-[11px] font-semibold px-2 py-1 rounded border border-[#D6D0C4] bg-white text-[#15803D] hover:bg-[#F0FDF4] transition-colors no-underline whitespace-nowrap"
        >
          WA
        </a>
        <a
          href={getShareHref(article, 'fb')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Bagikan "${article.title}" ke Facebook`}
          className="text-[11px] font-semibold px-2 py-1 rounded border border-[#D6D0C4] bg-white text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors no-underline whitespace-nowrap"
        >
          FB
        </a>
        <a
          href={getShareHref(article, 'x')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Bagikan "${article.title}" ke X`}
          className="text-[11px] font-semibold px-2 py-1 rounded border border-[#D6D0C4] bg-white text-[#18181B] hover:bg-[#F4F4F5] transition-colors no-underline whitespace-nowrap"
        >
          X
        </a>
        <a
          href={getShareHref(article, 'threads')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Bagikan "${article.title}" ke Threads`}
          className="text-[11px] font-semibold px-2 py-1 rounded border border-[#D6D0C4] bg-white text-[#18181B] hover:bg-[#F4F4F5] transition-colors no-underline whitespace-nowrap"
        >
          Threads
        </a>
        <a
          href={getShareHref(article, 'tg')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Bagikan "${article.title}" ke Telegram`}
          className="text-[11px] font-semibold px-2 py-1 rounded border border-[#D6D0C4] bg-white text-[#0369A1] hover:bg-[#F0F9FF] transition-colors no-underline whitespace-nowrap"
        >
          TG
        </a>
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          aria-label={`Salin tautan "${article.title}"`}
          className="text-[11px] font-semibold px-2 py-1 rounded border border-[#D6D0C4] bg-white text-[#52525B] hover:bg-[#F5F2EC] transition-colors cursor-pointer whitespace-nowrap"
        >
          {copied ? 'Disalin' : 'Salin'}
        </button>
      </div>
    );
  }

  return (
    <div className="border-y border-[#E5E0D5] py-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
          Bagikan Artikel Ini
        </span>
        {shareStatus && (
          <span className="text-xs font-medium text-[#1B4332]">{shareStatus}</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleShareWithImage()}
          className="px-3 py-1.5 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          {sharingImage ? 'Menyiapkan...' : 'Bagikan + Gambar'}
        </button>
        <a
          href={getShareHref(article, 'wa')}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md bg-[#25D366] text-[#052E16] hover:brightness-95 text-[11.5px] font-semibold transition no-underline whitespace-nowrap"
        >
          WhatsApp
        </a>
        <a
          href={getShareHref(article, 'fb')}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md bg-[#1877F2] text-white hover:brightness-95 text-[11.5px] font-semibold transition no-underline whitespace-nowrap"
        >
          Facebook
        </a>
        <a
          href={getShareHref(article, 'x')}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md bg-[#18181B] text-white hover:brightness-110 text-[11.5px] font-semibold transition no-underline whitespace-nowrap"
        >
          X
        </a>
        <a
          href={getShareHref(article, 'threads')}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md bg-[#101010] text-white hover:brightness-125 text-[11.5px] font-semibold transition no-underline whitespace-nowrap"
        >
          Threads
        </a>
        <a
          href={getShareHref(article, 'tg')}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md bg-[#229ED9] text-white hover:brightness-95 text-[11.5px] font-semibold transition no-underline whitespace-nowrap"
        >
          Telegram
        </a>
        <a
          href={getShareHref(article, 'pin')}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md bg-[#E60023] text-white hover:brightness-95 text-[11.5px] font-semibold transition no-underline whitespace-nowrap"
        >
          Pinterest
        </a>
        <a
          href={getShareHref(article, 'li')}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md bg-[#0A66C2] text-white hover:brightness-95 text-[11.5px] font-semibold transition no-underline whitespace-nowrap"
        >
          LinkedIn
        </a>
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="px-2.5 py-1.5 rounded-md bg-white border border-[#D6D0C4] text-[#27272A] hover:bg-[#F5F2EC] text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          {copied ? 'Disalin' : 'Salin Link'}
        </button>
        <button
          type="button"
          onClick={() => void handleDownloadCover()}
          className="px-2.5 py-1.5 rounded-md bg-white border border-[#D6D0C4] text-[#52525B] hover:bg-[#F5F2EC] text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          Unduh Gambar
        </button>
      </div>
      <p className="text-[11px] text-[#71717A] leading-relaxed">
        Setiap tombol berbagi otomatis menyertakan judul, ajakan &ldquo;{ARTICLE_SHARE_CTA}&rdquo;,
        dan tautan berita ringkas (untuk Facebook &amp; LinkedIn, teks pratinjau diisi otomatis dari
        meta gambar &amp; judul halaman sesuai aturan platform).
      </p>
    </div>
  );
};
