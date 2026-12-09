import { Sparkles } from 'lucide-react';
import type { SeasonalTheme } from '../lib/seasonal.ts';

interface SeasonalHeroDecorProps {
  theme: SeasonalTheme;
}

const SNOW_PARTICLES = [
  { left: '6%', top: '12%', size: 6, delay: '0s', duration: '9s' },
  { left: '16%', top: '28%', size: 4, delay: '1.2s', duration: '11s' },
  { left: '28%', top: '10%', size: 5, delay: '2.4s', duration: '10s' },
  { left: '42%', top: '20%', size: 7, delay: '0.6s', duration: '12s' },
  { left: '54%', top: '14%', size: 4, delay: '1.8s', duration: '9.5s' },
  { left: '68%', top: '24%', size: 6, delay: '0.3s', duration: '11.5s' },
  { left: '79%', top: '11%', size: 5, delay: '2.1s', duration: '10.5s' },
  { left: '91%', top: '22%', size: 6, delay: '0.9s', duration: '9.8s' },
  { left: '12%', top: '62%', size: 4, delay: '1.5s', duration: '12.5s' },
  { left: '36%', top: '70%', size: 5, delay: '2.8s', duration: '10.2s' },
  { left: '62%', top: '64%', size: 4, delay: '0.4s', duration: '11.2s' },
  { left: '86%', top: '68%', size: 5, delay: '1.7s', duration: '10.8s' },
];

export function SeasonalHeroBackground({ theme }: SeasonalHeroDecorProps) {
  if (theme.mode === 'standard') return null;

  if (theme.mode === 'december') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        {/* Subtle festive champagne-gold & evergreen aurora glow complementing TFS purple */}
        <div className="absolute -top-20 -right-16 w-72 h-72 rounded-full bg-emerald-500/10 dark:bg-emerald-400/10 blur-3xl" />
        <div className="absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-amber-400/12 dark:bg-amber-300/10 blur-3xl" />

        {/* Delicate floating snowflake & starlight accents */}
        {SNOW_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="tfs-snow-dot absolute rounded-full bg-white/80 dark:bg-[#F3DBFF]/65 shadow-[0_0_8px_rgba(255,255,255,0.6)]"
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}

        {/* Corner festive star filigree */}
        <svg
          className="absolute top-6 right-8 w-20 h-20 text-amber-500/25 dark:text-amber-300/20"
          viewBox="0 0 80 80"
          fill="none"
        >
          <path
            d="M40 4L44.8 35.2L76 40L44.8 44.8L40 76L35.2 44.8L4 40L35.2 35.2L40 4Z"
            fill="currentColor"
          />
        </svg>
      </div>
    );
  }

  // Jan 1 - Jan 15 New Year shimmer accent
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <div className="absolute -top-16 right-12 w-72 h-72 rounded-full bg-amber-400/15 dark:bg-amber-300/10 blur-3xl" />
      <div className="absolute bottom-0 left-10 w-72 h-72 rounded-full bg-[#9D4EDD]/15 blur-3xl" />
    </div>
  );
}

export function SeasonalGreetingBanner({ theme }: SeasonalHeroDecorProps) {
  if (theme.mode === 'standard') return null;

  if (theme.mode === 'december') {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
        <div className="rounded-2xl border border-emerald-700/20 dark:border-emerald-400/25 bg-gradient-to-r from-[#FDF9FF] via-[#F7FBF8] to-[#FFFDF6] dark:from-[#160F22] dark:via-[#101C18] dark:to-[#1B1510] p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-700/10 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-emerald-800 dark:text-emerald-300">
                {theme.badgeLabel} · Teni Fashion Styles
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-0.5">
                {theme.bannerTitle}
              </h2>
              <p className="text-sm text-[#3E2F54] dark:text-[#CFC0E3] mt-1 max-w-2xl">
                {theme.bannerWishes}
              </p>
            </div>
          </div>
          <p className="text-xs font-medium text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
            Gift Comfort & Style This December
          </p>
        </div>
      </section>
    );
  }

  // January 1 - January 15 New Year Banner, Wishes & Prayers
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
      <div className="rounded-2xl border border-amber-500/35 dark:border-amber-400/30 bg-gradient-to-br from-[#FFFDF7] via-[#FAF3FF] to-[#F4E6FF] dark:from-[#1C140A] dark:via-[#170E24] dark:to-[#221036] p-6 sm:p-8 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <Sparkles className="w-4 h-4" />
            <span>{theme.badgeLabel}</span>
          </div>
          <span className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
            From All of Us at TFS Ibadan
          </span>
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
          {theme.bannerTitle}
        </h2>

        <p className="text-sm sm:text-base text-[#3E2F54] dark:text-[#CFC0E3] leading-relaxed">
          {theme.bannerWishes}
        </p>

        {theme.prayers && (
          <div className="p-4 rounded-xl bg-white/85 dark:bg-[#0B0711]/70 border border-[#E4D3F8] dark:border-[#2E1F45]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6D11B8] dark:text-[#C77DFF] mb-1">
              Our New Year Prayer for You
            </p>
            <p className="text-sm sm:text-base italic leading-relaxed text-[#0D0814] dark:text-[#F7F1FF]">
              "{theme.prayers}"
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
