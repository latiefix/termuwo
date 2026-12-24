import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_RUNTIME_CONFIG,
  sanitizeSafeHttpsUrl,
  type AdSettingsConfig,
} from '../game/config';
import { emitTrackingEvent } from './TrackingScripts';

export const SMART_LINK_URL = DEFAULT_RUNTIME_CONFIG.ads.smartLinkUrl;

// Singleton node agar konten banner eksternal bertahan & pindah mulus antar tampilan
let sharedNativeContainer: HTMLDivElement | null = null;
let sharedNativePark: HTMLDivElement | null = null;
let lastNativeSrcLoaded = '';

function getSharedNativeContainer(containerId: string): HTMLDivElement | null {
  if (typeof document === 'undefined') return null;
  const safeId = /^[a-zA-Z0-9_-]{3,80}$/.test(containerId)
    ? containerId
    : DEFAULT_RUNTIME_CONFIG.ads.nativeContainerId;

  if (!sharedNativeContainer) {
    const existing = document.getElementById(safeId);
    if (existing instanceof HTMLDivElement) {
      sharedNativeContainer = existing;
    } else {
      const el = document.createElement('div');
      el.id = safeId;
      el.className = 'w-full';
      sharedNativeContainer = el;
    }
  } else if (sharedNativeContainer.id !== safeId) {
    sharedNativeContainer.id = safeId;
    sharedNativeContainer.innerHTML = '';
    lastNativeSrcLoaded = '';
  }
  return sharedNativeContainer;
}

function parkNativeContainer(): void {
  if (typeof document === 'undefined' || !sharedNativeContainer) return;
  if (!sharedNativePark) {
    const park = document.createElement('div');
    park.style.display = 'none';
    park.setAttribute('aria-hidden', 'true');
    document.body.appendChild(park);
    sharedNativePark = park;
  }
  if (sharedNativeContainer.parentNode !== sharedNativePark) {
    sharedNativePark.appendChild(sharedNativeContainer);
  }
}

export const SocialBarAdLoader: React.FC<{
  active: boolean;
  ads?: AdSettingsConfig;
}> = ({ active, ads = DEFAULT_RUNTIME_CONFIG.ads }) => {
  const loadedSrcRef = useRef('');

  useEffect(() => {
    if (!active || !ads.enableSocialBar || typeof document === 'undefined') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const safeSrc = sanitizeSafeHttpsUrl(ads.socialBarSrc, DEFAULT_RUNTIME_CONFIG.ads.socialBarSrc);
    if (loadedSrcRef.current === safeSrc) return;

    const existing = document.querySelector(`script[src="${safeSrc}"]`);
    if (existing) {
      loadedSrcRef.current = safeSrc;
      return;
    }

    loadedSrcRef.current = safeSrc;
    const script = document.createElement('script');
    script.src = safeSrc;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.onerror = () => {
      // Abaikan jika adblock/offline aktif
    };
    document.body.appendChild(script);
  }, [active, ads.enableSocialBar, ads.socialBarSrc]);

  return null;
};

export const PopUnderAdLoader: React.FC<{
  active: boolean;
  ads?: AdSettingsConfig;
}> = ({ active, ads = DEFAULT_RUNTIME_CONFIG.ads }) => {
  const loadedSrcRef = useRef('');

  useEffect(() => {
    if (!active || !ads.enablePopUnder || typeof document === 'undefined') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const safeSrc = sanitizeSafeHttpsUrl(ads.popUnderSrc, DEFAULT_RUNTIME_CONFIG.ads.popUnderSrc);
    if (!safeSrc || loadedSrcRef.current === safeSrc) return;

    const existing = document.querySelector(`script[src="${safeSrc}"]`);
    if (existing) {
      loadedSrcRef.current = safeSrc;
      return;
    }

    loadedSrcRef.current = safeSrc;
    const script = document.createElement('script');
    script.src = safeSrc;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.setAttribute('data-termul-popunder', 'true');
    script.onerror = () => {
      // Abaikan jika adblock/offline aktif
    };
    document.body.appendChild(script);
  }, [active, ads.enablePopUnder, ads.popUnderSrc]);

  return null;
};

export type ContextualAdCategory =
  | 'politik'
  | 'hukum'
  | 'ekonomi'
  | 'cek-fakta'
  | 'digital'
  | 'pendidikan';

interface ContextualAdSpec {
  id: ContextualAdCategory;
  categoryLabel: string;
  headline: string;
  subcopy: string;
  cta: string;
  imageSrc: string;
  imageAlt: string;
}

export const CONTEXTUAL_SMARTLINK_ADS: Record<ContextualAdCategory, ContextualAdSpec> = {
  ekonomi: {
    id: 'ekonomi',
    categoryLabel: 'Ekonomi',
    headline: 'Atur Keuangan & Tabungan 2027 dengan Langkah Praktis',
    subcopy: 'Referensi ringkas soal perencanaan anggaran, investasi legal, dan efisiensi pajak.',
    cta: 'Pelajari Sekarang',
    imageSrc: '/ads/ekonomi.webp',
    imageAlt: 'Ilustrasi kartun celengan tabungan, grafik koin bertingkat hijau, dan kalkulator kayu',
  },
  politik: {
    id: 'politik',
    categoryLabel: 'Kebijakan Publik',
    headline: 'Ringkasan Aturan & Kebijakan Publik 2027 untuk Warga',
    subcopy: 'Kenali perubahan regulasi penting yang berkaitan dengan keseharian masyarakat.',
    cta: 'Lihat Ringkasan',
    imageSrc: '/ads/politik.webp',
    imageAlt: 'Ilustrasi kartun editorial warga membawa gulungan kebijakan di depan gedung parlemen',
  },
  hukum: {
    id: 'hukum',
    categoryLabel: 'Hukum & Usaha',
    headline: 'Panduan Legalitas Usaha & Perlindungan Aset 2027',
    subcopy: 'Tips dasar perizinan, dokumen kontrak, dan kepatuhan usaha agar lebih tenang.',
    cta: 'Baca Panduan',
    imageSrc: '/ads/hukum.webp',
    imageAlt: 'Ilustrasi editorial timbangan keadilan kuningan, palu sidang, dan map dokumen hukum',
  },
  'cek-fakta': {
    id: 'cek-fakta',
    categoryLabel: 'Keamanan Digital',
    headline: 'Tips Aman dari Tautan Palsu & Penipuan Online',
    subcopy: 'Kenali ciri pesan mencurigakan dan langkah sederhana menjaga keamanan akun.',
    cta: 'Cek Tips Aman',
    imageSrc: '/ads/cek-fakta.webp',
    imageAlt: 'Ilustrasi kartun perisai detektif berkacamata memeriksa keamanan gembok ponsel',
  },
  digital: {
    id: 'digital',
    categoryLabel: 'Karier Digital',
    headline: 'Peluang Kerja & Skill AI Praktis di Tahun 2027',
    subcopy: 'Jelajahi ragam keterampilan teknologi modern yang relevan untuk kerja fleksibel.',
    cta: 'Mulai Eksplorasi',
    imageSrc: '/ads/digital.webp',
    imageAlt: 'Ilustrasi komik robot kecil ceria menaiki roket laptop menuju lampu ide',
  },
  pendidikan: {
    id: 'pendidikan',
    categoryLabel: 'Pendidikan',
    headline: 'Info Beasiswa & Kelas Peningkatan Skill 2027',
    subcopy: 'Kumpulan opsi pelatihan daring dan sertifikasi untuk memperluas wawasan.',
    cta: 'Lihat Program',
    imageSrc: '/ads/pendidikan.webp',
    imageAlt: 'Ilustrasi kartun topi wisuda di atas tumpukan buku terbuka, pensil, dan globe',
  },
};

const IllustratedArt: React.FC<{
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
}> = ({ src, alt, className = '', imgClassName = '' }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          width={640}
          height={480}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      ) : (
        <div
          aria-hidden="true"
          className="w-full h-full flex items-center justify-center bg-black/5 text-xs font-semibold text-current/60"
        >
          Ilustrasi
        </div>
      )}
    </div>
  );
};

interface ContextualBannerRendererProps {
  spec: ContextualAdSpec;
  href: string;
  placement: string;
  sidebar?: boolean;
  headline?: string;
  subcopy?: string;
  ctaLabel?: string;
}

const DistinctContextualBanner: React.FC<ContextualBannerRendererProps> = ({
  spec,
  href,
  placement,
  sidebar = false,
  headline,
  subcopy,
  ctaLabel,
}) => {
  const resolvedHeadline = headline ? headline.replace(/\s*[↗→]\s*$/, '') : spec.headline;
  const resolvedSubcopy = subcopy || spec.subcopy;
  const resolvedCta = ctaLabel ? ctaLabel.replace(/\s*[↗→]\s*$/, '') : spec.cta;
  const handleClick = () => emitTrackingEvent('ad_click', { placement, category: spec.id });

  // 1. EKONOMI — Gaya Editorial Cream-Mint Hangat, Ilustrasi Kiri + Grafik Batang Bergerak
  if (spec.id === 'ekonomi') {
    return (
      /* URL_SMARTLINK_ANDA: Seluruh area banner Ekonomi bisa diklik penuh */
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        aria-label={`Iklan: ${resolvedHeadline}`}
        data-ad-placement={placement}
        data-ad-category="ekonomi"
        onClick={handleClick}
        className={`ad-banner-interactive group w-full h-full rounded-2xl border border-[#BBDCC8] bg-gradient-to-br from-[#F3FAF5] via-[#ECF7F0] to-[#E1F2E8] text-[#143A28] no-underline cursor-pointer ${
          sidebar
            ? 'p-3.5 flex flex-col gap-2.5'
            : 'p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6'
        }`}
      >
        <div
          className={`relative shrink-0 ${
            sidebar ? 'w-full aspect-[16/10]' : 'w-full sm:w-44 md:w-52 h-36 sm:h-32'
          }`}
        >
          <IllustratedArt
            src={spec.imageSrc}
            alt={spec.imageAlt}
            className="w-full h-full rounded-xl bg-[#E8F5EC] border border-[#CFE6D8] ad-bob-soft"
          />
          {/* Grafik batang animasi hidup di sudut bawah ilustrasi */}
          <div
            aria-hidden="true"
            className="absolute -bottom-1.5 -right-1.5 flex items-end gap-1 rounded-lg bg-white/95 border border-[#C3DFCE] px-2 py-1.5 shadow-xs"
          >
            <span className="w-1.5 h-3 rounded-xs bg-[#86C79F] ad-bar-grow" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-4 rounded-xs bg-[#4EA674] ad-bar-grow" style={{ animationDelay: '220ms' }} />
            <span className="w-1.5 h-5 rounded-xs bg-[#1E7A4C] ad-bar-grow" style={{ animationDelay: '440ms' }} />
          </div>
        </div>

        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#2E6A4C]">
            <span>{spec.categoryLabel} · Iklan</span>
            <span className="text-[#4B755E]">TerMuWo News</span>
          </div>
          <div
            className={`font-serif-editorial font-bold leading-snug text-[#123323] ${
              sidebar ? 'text-[16px]' : 'text-lg sm:text-[21px]'
            }`}
          >
            {resolvedHeadline}
          </div>
          <p
            className={`text-[#325946] leading-relaxed ${
              sidebar ? 'text-[12px] line-clamp-2' : 'text-xs sm:text-[13px]'
            }`}
          >
            {resolvedSubcopy}
          </p>
          <div className={sidebar ? 'mt-auto pt-1.5' : 'mt-2'}>
            <span
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B6B44] group-hover:bg-[#145334] text-white font-semibold text-xs transition-colors ad-cta-breathe ${
                sidebar ? 'w-full px-4 py-2' : 'sm:text-[13px] px-4 py-2'
              }`}
            >
              <span>{resolvedCta}</span>
              <span className="ad-arrow-glide" aria-hidden="true">
                →
              </span>
            </span>
          </div>
        </div>
      </a>
    );
  }

  // 2. POLITIK — Gaya Kartun Koran Editorial (Newsprint Ivory + Halftone + Ilustrasi Kanan)
  if (spec.id === 'politik') {
    return (
      /* URL_SMARTLINK_ANDA: Seluruh area banner Politik bisa diklik penuh */
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        aria-label={`Iklan: ${resolvedHeadline}`}
        data-ad-placement={placement}
        data-ad-category="politik"
        onClick={handleClick}
        className={`ad-banner-interactive ad-politik-halftone group w-full h-full rounded-xl border-2 border-[#3C2F26]/80 bg-[#FFF9EB] text-[#261F1B] shadow-[3px_3px_0_rgba(60,47,38,0.12)] no-underline cursor-pointer ${
          sidebar
            ? 'p-3.5 flex flex-col-reverse gap-2.5'
            : 'p-4 sm:p-5 flex flex-col-reverse sm:flex-row sm:items-center gap-4 sm:gap-6'
        }`}
      >
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#9A3412]">
            <span>{spec.categoryLabel}</span>
            <span aria-hidden="true" className="text-[#B89E82]">
              ·
            </span>
            <span className="text-[#6B5A4C]">Iklan · TerMuWo News</span>
          </div>
          <div
            className={`font-serif-editorial font-bold leading-snug text-[#1F1814] ${
              sidebar ? 'text-[16px]' : 'text-lg sm:text-[22px]'
            }`}
          >
            {resolvedHeadline}
          </div>
          <p
            className={`text-[#54463B] leading-relaxed ${
              sidebar ? 'text-[12px] line-clamp-2' : 'text-xs sm:text-[13px]'
            }`}
          >
            {resolvedSubcopy}
          </p>
          <div className={sidebar ? 'mt-auto pt-1.5' : 'mt-2'}>
            <span
              className={`inline-flex items-center justify-center gap-1.5 rounded-md bg-[#9A3412] group-hover:bg-[#7C290D] text-[#FFFDF8] font-bold text-xs transition-colors ad-cta-breathe ${
                sidebar ? 'w-full px-4 py-2' : 'sm:text-[13px] px-4 py-2'
              }`}
            >
              <span>{resolvedCta}</span>
              <span className="ad-arrow-glide" aria-hidden="true">
                →
              </span>
            </span>
          </div>
        </div>

        <div
          className={`shrink-0 ${
            sidebar ? 'w-full aspect-[16/10]' : 'w-full sm:w-44 md:w-52 h-36 sm:h-32'
          }`}
        >
          <IllustratedArt
            src={spec.imageSrc}
            alt={spec.imageAlt}
            className="w-full h-full rounded-lg bg-[#FAF2DE] border border-[#D9C7A3] shadow-xs ad-tilt-gentle"
          />
        </div>
      </a>
    );
  }

  // 3. HUKUM & KPK — Gaya Majalah Hukum Klasik (Parchment Linen + Bingkai Kuningan + Pendulum)
  if (spec.id === 'hukum') {
    return (
      /* URL_SMARTLINK_ANDA: Seluruh area banner Hukum bisa diklik penuh */
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        aria-label={`Iklan: ${resolvedHeadline}`}
        data-ad-placement={placement}
        data-ad-category="hukum"
        onClick={handleClick}
        className={`ad-banner-interactive group w-full h-full rounded-xl border border-[#CFC4B0] bg-[#F7F3EC] text-[#1E242B] no-underline cursor-pointer ${
          sidebar
            ? 'p-3.5 flex flex-col gap-2.5'
            : 'p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6'
        }`}
      >
        <div className={`min-w-0 flex-1 flex flex-col gap-1.5 ${sidebar ? 'order-2' : 'order-2 sm:order-1'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#7A5714]">
            <span>{spec.categoryLabel} · Iklan</span>
            <span className="text-[#696052]">TerMuWo News</span>
          </div>
          <div
            className={`font-serif-editorial font-bold leading-snug text-[#1C2127] ${
              sidebar ? 'text-[16px]' : 'text-lg sm:text-[21px]'
            }`}
          >
            {resolvedHeadline}
          </div>
          <div
            aria-hidden="true"
            className="h-[2px] w-20 rounded-full bg-[#B58B34] ad-underline-slide"
          />
          <p
            className={`text-[#49443C] leading-relaxed mt-0.5 ${
              sidebar ? 'text-[12px] line-clamp-2' : 'text-xs sm:text-[13px]'
            }`}
          >
            {resolvedSubcopy}
          </p>
          <div className={sidebar ? 'mt-auto pt-1.5' : 'mt-2'}>
            <span
              className={`inline-flex items-center justify-center gap-1.5 rounded-md bg-[#232B35] group-hover:bg-[#141A21] text-[#F9EED1] font-semibold text-xs transition-colors ad-cta-breathe ${
                sidebar ? 'w-full px-4 py-2' : 'sm:text-[13px] px-4 py-2'
              }`}
            >
              <span>{resolvedCta}</span>
              <span className="ad-arrow-glide" aria-hidden="true">
                →
              </span>
            </span>
          </div>
        </div>

        <div
          className={`relative shrink-0 p-1 rounded-xl bg-white border border-[#D8CCB6] ${
            sidebar
              ? 'order-1 w-full aspect-[16/10]'
              : 'order-1 sm:order-2 w-full sm:w-[172px] aspect-[4/3] sm:h-[128px]'
          }`}
        >
          <IllustratedArt
            src={spec.imageSrc}
            alt={spec.imageAlt}
            className="w-full h-full rounded-lg bg-[#F5F0E6]"
            imgClassName="ad-pendulum"
          />
        </div>
      </a>
    );
  }

  // 4. CEK FAKTA — Gaya Kartun Detektif Ramah (Mint-Teal Lembut + Gelombang Radar Halus)
  if (spec.id === 'cek-fakta') {
    return (
      /* URL_SMARTLINK_ANDA: Seluruh area banner Cek Fakta bisa diklik penuh */
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        aria-label={`Iklan: ${resolvedHeadline}`}
        data-ad-placement={placement}
        data-ad-category="cek-fakta"
        onClick={handleClick}
        className={`ad-banner-interactive group w-full h-full rounded-3xl border border-[#B2E1D8] bg-gradient-to-r from-[#E9FAF7] via-[#F2FCFA] to-[#E5F7F3] text-[#0D3833] no-underline cursor-pointer ${
          sidebar
            ? 'p-3.5 flex flex-col gap-2.5'
            : 'p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6'
        }`}
      >
        <div
          className={`relative shrink-0 flex items-center justify-center ${
            sidebar ? 'w-full aspect-[16/10]' : 'w-full sm:w-44 md:w-48 h-36 sm:h-32'
          }`}
        >
          {/* Cincin radar lembut berdenyut di belakang ilustrasi detektif */}
          <span
            aria-hidden="true"
            className="absolute inset-4 rounded-2xl border-2 border-[#2BB394]/45 ad-radar-soft pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="absolute inset-4 rounded-2xl border-2 border-[#2BB394]/30 ad-radar-soft ad-radar-delay pointer-events-none"
          />
          <IllustratedArt
            src={spec.imageSrc}
            alt={spec.imageAlt}
            className="relative z-10 w-full h-full rounded-2xl bg-[#ECFAF8] border border-[#BDE5DD] ad-bob-soft"
          />
        </div>

        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#0F6E5D]">
            <span>{spec.categoryLabel} · Iklan</span>
            <span className="text-[#3C766B]">TerMuWo News</span>
          </div>
          <div
            className={`font-cozy font-bold leading-snug text-[#0B332E] ${
              sidebar ? 'text-[16px]' : 'text-lg sm:text-[21px]'
            }`}
          >
            {resolvedHeadline}
          </div>
          <p
            className={`text-[#2B5A53] leading-relaxed ${
              sidebar ? 'text-[12px] line-clamp-2' : 'text-xs sm:text-[13px]'
            }`}
          >
            {resolvedSubcopy}
          </p>
          <div className={sidebar ? 'mt-auto pt-1.5' : 'mt-2'}>
            <span
              className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0E7A5D] group-hover:bg-[#0A5E47] text-white font-bold text-xs transition-colors ad-cta-breathe ${
                sidebar ? 'w-full px-5 py-2' : 'sm:text-[13px] px-5 py-2'
              }`}
            >
              <span>{resolvedCta}</span>
              <span className="ad-arrow-glide" aria-hidden="true">
                →
              </span>
            </span>
          </div>
        </div>
      </a>
    );
  }

  // 5. DIGITAL — Gaya Komik Teknologi Ceria (Pastel Periwinkle + Roket Laptop Melayang)
  if (spec.id === 'digital') {
    return (
      /* URL_SMARTLINK_ANDA: Seluruh area banner Digital bisa diklik penuh */
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        aria-label={`Iklan: ${resolvedHeadline}`}
        data-ad-placement={placement}
        data-ad-category="digital"
        onClick={handleClick}
        className={`ad-banner-interactive group w-full h-full rounded-2xl border border-[#C3CCF5] bg-gradient-to-br from-[#F3F5FF] via-[#EBEEFF] to-[#E0E7FF] text-[#1A2454] no-underline cursor-pointer ${
          sidebar
            ? 'p-3.5 flex flex-col-reverse gap-2.5'
            : 'p-4 sm:p-5 flex flex-col-reverse sm:flex-row sm:items-center gap-4 sm:gap-6'
        }`}
      >
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#3148D4]">
            <span>{spec.categoryLabel}</span>
            <span aria-hidden="true" className="text-[#99A5DF]">
              ·
            </span>
            <span className="text-[#4F5B94]">Iklan · TerMuWo News</span>
          </div>
          <div
            className={`font-cozy font-bold leading-snug text-[#16204A] ${
              sidebar ? 'text-[16px]' : 'text-lg sm:text-[21px]'
            }`}
          >
            {resolvedHeadline}
          </div>
          <p
            className={`text-[#3B4678] leading-relaxed ${
              sidebar ? 'text-[12px] line-clamp-2' : 'text-xs sm:text-[13px]'
            }`}
          >
            {resolvedSubcopy}
          </p>
          <div className={sidebar ? 'mt-auto pt-1.5' : 'mt-2'}>
            <span
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3148D4] group-hover:bg-[#2437AE] text-white font-bold text-xs transition-colors ad-cta-breathe ${
                sidebar ? 'w-full px-4.5 py-2' : 'sm:text-[13px] px-4.5 py-2'
              }`}
            >
              <span>{resolvedCta}</span>
              <span className="ad-arrow-glide" aria-hidden="true">
                →
              </span>
            </span>
          </div>
        </div>

        <div
          className={`relative shrink-0 ${
            sidebar ? 'w-full aspect-[16/10]' : 'w-full sm:w-44 md:w-52 h-36 sm:h-32'
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute -top-1 -left-1 z-20 w-5 h-5 text-[#F59E0B] ad-twinkle pointer-events-none"
            fill="currentColor"
          >
            <path d="M12 2l2.1 6.4L20.5 10l-6.4 1.6L12 18l-2.1-6.4L3.5 10l6.4-1.6L12 2z" />
          </svg>
          <IllustratedArt
            src={spec.imageSrc}
            alt={spec.imageAlt}
            className="w-full h-full rounded-2xl bg-[#EEF2FF] border border-[#C7D0F6] ad-rocket-glide"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute -bottom-1 right-2 z-20 w-4 h-4 text-[#3148D4] ad-twinkle pointer-events-none"
            style={{ animationDelay: '0.8s' }}
            fill="currentColor"
          >
            <path d="M12 2l2.1 6.4L20.5 10l-6.4 1.6L12 18l-2.1-6.4L3.5 10l6.4-1.6L12 2z" />
          </svg>
        </div>
      </a>
    );
  }

  // 6. PENDIDIKAN — Gaya Buku Catatan Bergaris + Stiker Kartun + Pesawat Kertas Meluncur
  return (
    /* URL_SMARTLINK_ANDA: Seluruh area banner Pendidikan bisa diklik penuh */
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      aria-label={`Iklan: ${resolvedHeadline}`}
      data-ad-placement={placement}
      data-ad-category="pendidikan"
      onClick={handleClick}
      className={`ad-banner-interactive ad-notebook-lines group w-full h-full rounded-2xl border border-[#C4D7F5] bg-[#F5F9FF] text-[#172C59] no-underline cursor-pointer ${
        sidebar
          ? 'p-3.5 flex flex-col gap-2.5'
          : 'p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6'
      }`}
    >
      <div
        className={`relative shrink-0 p-1.5 rounded-xl bg-white border border-[#D4E2F8] shadow-xs ad-sticker-wobble ${
          sidebar ? 'w-full aspect-[16/10]' : 'w-full sm:w-44 md:w-52 h-36 sm:h-32'
        }`}
      >
        <IllustratedArt
          src={spec.imageSrc}
          alt={spec.imageAlt}
          className="w-full h-full rounded-lg bg-[#F4F8FF]"
        />
      </div>

      <div className="relative min-w-0 flex-1 flex flex-col gap-1.5">
        {/* Pesawat kertas bergerak halus di sudut kanan atas teks */}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="hidden sm:block absolute top-0 right-1 w-6 h-6 text-[#1E50B8]/70 ad-plane-glide pointer-events-none"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 2L11 13" />
          <path d="M22 2l-7 20-4-9-9-4 20-7z" />
        </svg>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#1E50B8]">
          <span>{spec.categoryLabel}</span>
          <span aria-hidden="true" className="text-[#9AB5E8]">
            ·
          </span>
          <span className="text-[#4B6496]">Iklan · TerMuWo News</span>
        </div>
        <div
          className={`font-serif-editorial font-bold leading-snug text-[#13264F] ${
            sidebar ? 'text-[16px] sm:pr-7' : 'text-lg sm:text-[21px] sm:pr-8'
          }`}
        >
          {resolvedHeadline}
        </div>
        <p
          className={`text-[#354E7D] leading-relaxed ${
            sidebar ? 'text-[12px] line-clamp-2' : 'text-xs sm:text-[13px]'
          }`}
        >
          {resolvedSubcopy}
        </p>
        <div className={sidebar ? 'mt-auto pt-1.5' : 'mt-2'}>
          <span
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E50B8] group-hover:bg-[#173E91] text-white font-semibold text-xs transition-colors ad-cta-breathe ${
              sidebar ? 'w-full px-4 py-2' : 'sm:text-[13px] px-4 py-2'
            }`}
          >
            <span>{resolvedCta}</span>
            <span className="ad-arrow-glide" aria-hidden="true">
              →
            </span>
          </span>
        </div>
      </div>
    </a>
  );
};

interface NativeBannerSlotProps {
  label?: string;
  ctaText?: string;
  adCategory?: ContextualAdCategory;
  ads?: AdSettingsConfig;
}

export const NativeBannerSlot: React.FC<NativeBannerSlotProps> = ({
  label = 'Rekomendasi Sponsor',
  ctaText,
  adCategory = 'cek-fakta',
  ads = DEFAULT_RUNTIME_CONFIG.ads,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [hasExternalBanner, setHasExternalBanner] = useState(false);

  // URL_SMARTLINK_ANDA: Diambil dari pengaturan Admin (/admin > Iklan) atau default di src/game/config.ts
  const safeSmartLink = sanitizeSafeHttpsUrl(
    ads.smartLinkUrl,
    DEFAULT_RUNTIME_CONFIG.ads.smartLinkUrl
  );
  const safeBannerSrc = sanitizeSafeHttpsUrl(
    ads.nativeBannerSrc,
    DEFAULT_RUNTIME_CONFIG.ads.nativeBannerSrc
  );
  const spec = CONTEXTUAL_SMARTLINK_ADS[adCategory];

  useEffect(() => {
    const host = hostRef.current;
    const container = getSharedNativeContainer(ads.nativeContainerId);
    if (!host || !container || typeof document === 'undefined') return;

    host.appendChild(container);

    const checkHasChildren = () => {
      const filled =
        container.childElementCount > 0 || (container.textContent?.trim().length ?? 0) > 0;
      setHasExternalBanner(filled);
    };
    checkHasChildren();

    const observer = new MutationObserver(checkHasChildren);
    observer.observe(container, { childList: true, subtree: true });

    const isOnline = typeof navigator === 'undefined' || navigator.onLine;
    if (isOnline && (container.childElementCount === 0 || lastNativeSrcLoaded !== safeBannerSrc)) {
      document.querySelectorAll('script[data-termul-native="true"]').forEach((node) => node.remove());
      lastNativeSrcLoaded = safeBannerSrc;
      const script = document.createElement('script');
      script.async = true;
      script.setAttribute('fetchpriority', 'high');
      script.setAttribute('data-cfasync', 'false');
      script.setAttribute('data-termul-native', 'true');
      script.src = safeBannerSrc;
      script.onerror = () => {
        checkHasChildren();
      };
      host.appendChild(script);
    }

    return () => {
      observer.disconnect();
      parkNativeContainer();
    };
  }, [ads.nativeContainerId, safeBannerSrc]);

  return (
    <aside aria-label={label} className="w-full text-left">
      <div
        ref={hostRef}
        className={`w-full overflow-x-auto [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-md ${
          hasExternalBanner
            ? 'rounded-xl bg-[#FFFDF8] border border-[#E5E0D5] p-3 min-h-[104px]'
            : ''
        }`}
      >
        {!hasExternalBanner && (
          <DistinctContextualBanner
            spec={spec}
            href={safeSmartLink}
            placement={`native_fallback_${adCategory}`}
            ctaLabel={ctaText}
          />
        )}
      </div>
    </aside>
  );
};

export type SmartLinkVariant =
  | 'menu'
  | 'result'
  | 'footer'
  | 'help'
  | 'leaderboard'
  | 'pause'
  | 'dialog';

interface SmartLinkProps {
  variant?: SmartLinkVariant;
  id?: string;
  ads?: AdSettingsConfig;
}

export const SmartLinkSponsorButton: React.FC<SmartLinkProps> = ({
  variant = 'menu',
  id,
  ads = DEFAULT_RUNTIME_CONFIG.ads,
}) => {
  // URL_SMARTLINK_ANDA: Diambil dari pengaturan Admin (/admin > Iklan)
  const safeSmartLink = sanitizeSafeHttpsUrl(
    ads.smartLinkUrl,
    DEFAULT_RUNTIME_CONFIG.ads.smartLinkUrl
  );

  if (variant === 'footer') {
    if (!ads.enableFooterSmartLink) return null;
    return (
      <a
        id={id}
        href={safeSmartLink}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={() => emitTrackingEvent('ad_click', { placement: 'footer' })}
        className="inline-flex items-center gap-1 bg-[#FFF7DF] hover:bg-[#FCEEC5] border border-[#E5C158] text-[#785926] font-cozy font-bold text-[10px] sm:text-[11px] px-2 sm:px-2.5 py-0.5 rounded-full transition no-underline whitespace-nowrap shrink-0"
      >
        <span>{ads.smartLinkCopyFooter || 'Info Sponsor'}</span>
        <span className="ad-arrow-glide" aria-hidden="true">
          →
        </span>
      </a>
    );
  }

  if (
    variant === 'help' ||
    variant === 'leaderboard' ||
    variant === 'pause' ||
    variant === 'dialog'
  ) {
    if (!ads.enableModalSmartLink) return null;
    const label =
      variant === 'help'
        ? ads.smartLinkCopyHelp || 'Eksplorasi Topik & Panduan Lainnya'
        : variant === 'leaderboard'
        ? ads.smartLinkCopyLeaderboard || 'Cek Info Sponsor Hari Ini'
        : variant === 'pause'
        ? ads.smartLinkCopyPause || 'Lihat Info Menarik Selagi Jeda'
        : ads.smartLinkCopyConfirm || 'Cek Info Menarik Sebelum Mengakhiri';
    return (
      <a
        id={id}
        href={safeSmartLink}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={() => emitTrackingEvent('ad_click', { placement: variant })}
        className="ad-banner-interactive w-full inline-flex items-center justify-center gap-1.5 bg-[#FFF9E8] hover:bg-[#FFF2CC] border border-[#E5C158] text-[#7A5C28] font-cozy font-bold text-[11px] py-2 px-3 rounded-xl no-underline cursor-pointer"
      >
        <span>{label}</span>
        <span className="ad-arrow-glide" aria-hidden="true">
          →
        </span>
      </a>
    );
  }

  if (variant === 'menu' && !ads.enableMenuSmartLink) return null;
  if (variant === 'result' && !ads.enableResultSmartLink) return null;

  const buttonCopy =
    variant === 'result'
      ? ads.smartLinkCopyResult || 'Lihat Info Sponsor & Rekomendasi'
      : ads.smartLinkCopyMenu || 'Info & Penawaran Sponsor';

  return (
    <a
      id={id}
      href={safeSmartLink}
      target="_blank"
      rel="noopener noreferrer sponsored"
      onClick={() => emitTrackingEvent('ad_click', { placement: variant })}
      className="ad-banner-interactive w-full inline-flex items-center justify-center gap-1.5 bg-[#FFFDF8] hover:bg-[#FFF6DB] border border-[#DEC989] text-[#6B501E] font-cozy font-bold text-[11px] sm:text-xs py-2.5 px-3 rounded-xl no-underline cursor-pointer"
    >
      <span>{buttonCopy}</span>
      <span className="ad-arrow-glide" aria-hidden="true">
        →
      </span>
    </a>
  );
};

export type EditorialBannerVariant = 'leaderboard' | 'billboard' | 'in_article' | 'sidebar_rect';

interface EditorialBannerAdProps {
  variant: EditorialBannerVariant;
  placement: string;
  adCategory?: ContextualAdCategory;
  headline?: string;
  subcopy?: string;
  ctaLabel?: string;
  ads?: AdSettingsConfig;
}

/**
 * Slot banner iklan SmartLink Ads berilustrasi kontekstual (6 gaya visual berbeda,
 * nyaman di mata, animasi looping nyata tanpa kilatan menyilaukan, full-area clickable).
 */
export const EditorialBannerAd: React.FC<EditorialBannerAdProps> = ({
  variant,
  placement,
  adCategory = 'politik',
  headline,
  subcopy,
  ctaLabel,
  ads = DEFAULT_RUNTIME_CONFIG.ads,
}) => {
  if (!ads.enableMenuSmartLink) return null;

  // URL_SMARTLINK_ANDA: Ganti URL Smartlink melalui Dashboard Admin (/admin > Iklan)
  // atau nilai default di src/game/config.ts
  const safeSmartLink = sanitizeSafeHttpsUrl(
    ads.smartLinkUrl,
    DEFAULT_RUNTIME_CONFIG.ads.smartLinkUrl
  );

  const spec = CONTEXTUAL_SMARTLINK_ADS[adCategory] || CONTEXTUAL_SMARTLINK_ADS.politik;

  return (
    <DistinctContextualBanner
      spec={spec}
      href={safeSmartLink}
      placement={placement}
      sidebar={variant === 'sidebar_rect'}
      headline={headline}
      subcopy={subcopy}
      ctaLabel={ctaLabel}
    />
  );
};

interface GamePromoBannerProps {
  activeMaxWaves: number;
  onScrollToNameInput: () => void;
  compact?: boolean;
  placement?: string;
}

/**
 * Banner promo internal "Game TerMuWo" beranimasi hidup (diorama bergerak lembut,
 * tombol emas bernapas halus). BUKAN SmartLink Ads: klik di seluruh area kartu
 * menggulir halus ke header Game TerMuWo dan memfokuskan input "Nama penjaga".
 */
export const GamePromoBanner: React.FC<GamePromoBannerProps> = ({
  activeMaxWaves,
  onScrollToNameInput,
  compact = false,
  placement = 'game-termuwo-inline',
}) => (
  <button
    type="button"
    data-promo={placement}
    onClick={onScrollToNameInput}
    aria-label="Istirahat sejenak, kalahkan Raja Termul! Klik untuk mengisi Nama penjaga dan bermain gratis."
    className={`ad-banner-interactive group w-full h-full rounded-2xl border border-[#2D5E3F] bg-[#14301F] text-white text-left cursor-pointer ${
      compact
        ? 'p-3.5 flex flex-col gap-2.5'
        : 'p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 sm:gap-5'
    }`}
  >
    {/* Mini diorama hidup Game TerMuWo */}
    <div
      className={`relative rounded-xl overflow-hidden border border-[#E5C158]/50 bg-[#0D2115] shrink-0 ad-bob-soft ${
        compact ? 'w-full aspect-[16/9]' : 'w-full sm:w-48 md:w-52 h-32 sm:h-28'
      }`}
    >
      <img
        src="/og-banner.webp"
        alt="Ilustrasi arena game TerMuWo: Kuda Prabowo, Padi MBG, dan Raja Termul"
        width={1200}
        height={630}
        loading="eager"
        decoding="async"
        className="w-full h-full object-cover ad-diorama-pan"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0D2115]/60 via-transparent to-transparent pointer-events-none" />
      <span
        aria-hidden="true"
        className="absolute bottom-2 left-2 rounded-md bg-[#E5C158] text-[#1D1606] font-cozy font-bold text-[10px] px-2 py-0.5 shadow-sm"
      >
        {activeMaxWaves} Gelombang
      </span>
    </div>

    <div className="min-w-0 flex-1 flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#FDE08B]">
        <span>Hiburan Gratis · Tanpa Login</span>
        <span className="text-[#C8DACF]">TerMuWo News</span>
      </div>
      <div
        className={`font-cozy font-bold text-white leading-snug ${
          compact ? 'text-[16px]' : 'text-lg sm:text-[21px]'
        }`}
      >
        {compact ? 'Main Game TerMuWo Gratis!' : 'Istirahat sejenak, kalahkan Raja Termul!'}
      </div>
      <p className={`text-[#D2E2D8] leading-relaxed ${compact ? 'text-[12px]' : 'text-xs'}`}>
        {compact
          ? 'Siasat ringan melawan Raja Termul langsung di browser.'
          : 'Mainkan game strategi ringan langsung di browser. Klik kartu ini untuk mengisi nama penjaga di atas.'}
      </p>
      <div className={compact ? 'mt-auto pt-1.5' : 'mt-1.5'}>
        <span
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E5C158] group-hover:bg-[#F0D071] text-[#1D1606] font-cozy font-bold text-xs whitespace-nowrap transition-colors ad-cta-breathe ${
            compact ? 'w-full py-2 px-4' : 'px-5 py-2.5 sm:text-[13px]'
          }`}
        >
          <span>Mainkan Gratis</span>
          <span className="ad-arrow-glide" aria-hidden="true">
            →
          </span>
        </span>
      </div>
    </div>
  </button>
);

