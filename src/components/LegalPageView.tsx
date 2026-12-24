import React from 'react';
import type { AppRuntimeConfig } from '../game/config';
import {
  LEGAL_PAGES,
  type LegalPageContent,
  type LegalPageSlug,
} from '../game/legal';
import { EditorialBannerAd, GamePromoBanner, NativeBannerSlot } from './AdSlots';

interface LegalPageViewProps {
  page: LegalPageContent;
  runtimeConfig: AppRuntimeConfig;
  activeMaxWaves: number;
  onNavigateLegal: (slug: LegalPageSlug) => void;
  onNavigateHome: () => void;
  onScrollToNameInput: () => void;
}

export const LegalPageView: React.FC<LegalPageViewProps> = ({
  page,
  runtimeConfig,
  activeMaxWaves,
  onNavigateLegal,
  onNavigateHome,
  onScrollToNameInput,
}) => {
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10 pb-6">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs text-[#71717A] mb-6"
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="hover:text-[#1B4332] no-underline"
        >
          Beranda
        </a>
        <span aria-hidden="true">/</span>
        <span className="text-[#3F3F46]">{page.navLabel}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <div className="border-t-2 border-[#18181B] pt-4 flex flex-col gap-1">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#18181B] mb-2">
              Halaman Resmi
            </div>
            {LEGAL_PAGES.map((item) => (
              <a
                key={item.slug}
                href={`/${item.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateLegal(item.slug);
                }}
                className={`py-2 text-sm no-underline border-b border-[#E5E0D5] last:border-b-0 transition-colors ${
                  item.slug === page.slug
                    ? 'font-semibold text-[#1B4332]'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {item.navLabel}
              </a>
            ))}
          </div>

          {(runtimeConfig.ads.enableLegalSidebarGame ||
            runtimeConfig.ads.enableLegalSidebarSmartLink) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 items-stretch">
              {runtimeConfig.ads.enableLegalSidebarGame && (
                <GamePromoBanner
                  compact
                  placement="legal_sidebar_game"
                  activeMaxWaves={activeMaxWaves}
                  onScrollToNameInput={onScrollToNameInput}
                />
              )}

              {runtimeConfig.ads.enableLegalSidebarSmartLink && (
                <EditorialBannerAd
                  variant="sidebar_rect"
                  placement="legal_sidebar_smartlink"
                  adCategory="hukum"
                  ads={runtimeConfig.ads}
                />
              )}
            </div>
          )}
        </aside>

        <article className="lg:col-span-8 bg-white border border-[#E5E0D5] rounded-lg p-6 sm:p-10">
          <div className="text-xs text-[#71717A] mb-2">
            Terakhir diperbarui: {page.updatedAt}
          </div>
          <h1 className="font-serif-editorial font-bold text-3xl sm:text-4xl text-[#18181B] leading-tight">
            {page.title}
          </h1>
          <p className="mt-3 text-base text-[#52525B] leading-relaxed pb-6 border-b border-[#E5E0D5]">
            {page.description}
          </p>

          <div className="mt-7 flex flex-col gap-7 max-w-2xl">
            {page.sections.map((section, idx) => (
              <section key={idx} className="flex flex-col gap-2.5">
                <h2 className="font-serif-editorial font-bold text-xl text-[#18181B]">
                  {section.heading}
                </h2>
                {section.paragraphs.map((p, pIdx) => (
                  <p key={pIdx} className="text-[15px] leading-[1.75] text-[#27272A]">
                    {p}
                  </p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="list-disc pl-5 flex flex-col gap-1.5 text-[15px] leading-relaxed text-[#27272A]">
                    {section.bullets.map((b, bIdx) => (
                      <li key={bIdx}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            <div className="pt-6 border-t border-[#E5E0D5] text-xs text-[#71717A]">
              Alamat email resmi redaksi akan segera dicantumkan setelah domain resmi portal aktif.
            </div>
          </div>
        </article>
      </div>

      {/* Slot Native Banner Adsterra di Bagian Bawah Halaman Redaksi & Info Legal */}
      {runtimeConfig.ads.enableLegalBottomNative && (
        <div className="mt-10">
          <NativeBannerSlot
            label={runtimeConfig.ads.nativeBannerLabelMenu || 'Rekomendasi Sponsor'}
            adCategory="cek-fakta"
            ads={runtimeConfig.ads}
          />
        </div>
      )}
    </main>
  );
};
