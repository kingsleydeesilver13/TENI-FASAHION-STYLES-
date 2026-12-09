import { useState } from 'react';
import { Scissors } from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

const STUDIO_META: Record<
  string,
  { tag: string; headline: string; sub: string; gradient: string }
> = {
  'plain-jorts': {
    tag: 'TFS Denim Lab',
    headline: 'Plain Jorts',
    sub: 'Wide-Cut Washed Denim · Pending Studio Photo',
    gradient:
      'from-[#ECE1FB] via-[#DFC8FA] to-[#CBB0F2] dark:from-[#161024] dark:via-[#22173A] dark:to-[#110C1D]',
  },
  'plain-jorts-indigo': {
    tag: 'TFS Denim Lab',
    headline: 'Two-Tone Jorts',
    sub: 'Vintage Indigo Panel · Pending Studio Photo',
    gradient:
      'from-[#E5ECFA] via-[#D2DEFA] to-[#BFCBF0] dark:from-[#0F162B] dark:via-[#192344] dark:to-[#0C1020]',
  },
  'sticker-jorts': {
    tag: 'TFS Custom Patch',
    headline: 'Sticker Jorts',
    sub: 'Embroidered Street Emblems · Pending Studio Photo',
    gradient:
      'from-[#F2DCFF] via-[#E1BEFC] to-[#CFA0F5] dark:from-[#1E0F33] dark:via-[#2D164E] dark:to-[#130A21]',
  },
  'sticker-jorts-graphic': {
    tag: 'TFS Custom Patch',
    headline: 'Graphic Jorts',
    sub: 'Indigo Wash Badges · Pending Studio Photo',
    gradient:
      'from-[#EEE3FC] via-[#DAC2F7] to-[#C8A8EE] dark:from-[#19112A] dark:via-[#281A45] dark:to-[#120B1F]',
  },
};

export function SmartImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  const isStudioCard = src.startsWith('tfs://studio/');
  const studioKey = isStudioCard ? src.slice('tfs://studio/'.length) : '';
  const meta = STUDIO_META[studioKey];

  if (!src || failed || isStudioCard) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br ${
          meta?.gradient ||
          'from-[#EFE2FF] via-[#E4CEFF] to-[#D6B4FC] dark:from-[#1B102B] dark:via-[#26163C] dark:to-[#140B21]'
        } text-[#0D0814] dark:text-[#F7F1FF] relative overflow-hidden`}
        role="img"
        aria-label={alt}
      >
        <div
          className="absolute inset-3 rounded-xl border border-dashed border-[#6D11B8]/25 dark:border-[#C77DFF]/25 pointer-events-none"
          aria-hidden="true"
        />
        <div className="w-11 h-11 rounded-full border border-[#6D11B8]/30 dark:border-[#9D4EDD]/40 flex items-center justify-center mb-2.5 bg-white/65 dark:bg-black/30">
          <Scissors className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
        </div>
        <span className="text-[10px] font-semibold tracking-widest uppercase text-[#6D11B8] dark:text-[#C77DFF]">
          {meta?.tag || 'TFS Studio'}
        </span>
        <span className="font-display text-xl font-semibold tracking-tight mt-0.5">
          {meta?.headline || 'TFS'}
        </span>
        {(fallbackTitle || meta?.sub) && (
          <span className="mt-1 text-[11px] text-[#5A4970] dark:text-[#B4A3CC] max-w-[200px] leading-snug">
            {fallbackTitle || meta?.sub}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
