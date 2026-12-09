import { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Share2, X } from 'lucide-react';
import { BRAND_INFO, buildWhatsAppUrl } from '../lib/format.ts';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  url: string;
}

export function ShareModal({ open, onClose, title, subtitle, url }: ShareModalProps) {
  const [copied, setCopied] = useState<'link' | 'instagram' | 'tiktok' | null>(null);

  if (!open) return null;

  const shareText = `Check out ${title} from Teni Fashion Styles (TFS) — ${subtitle}\n${url}`;

  const copyText = async (mode: 'link' | 'instagram' | 'tiktok', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(mode);
      setTimeout(() => setCopied(null), 2200);
    } catch {
      setCopied(mode);
      setTimeout(() => setCopied(null), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: subtitle, url });
      } catch {
        // User cancelled native share
      }
    } else {
      copyText('link', url);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${title}`}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FFFFFF] dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
              Share TFS Look
            </p>
            <h3 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-0.5">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 rounded-lg text-[#5A4970] dark:text-[#B4A3CC] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] mb-5">{subtitle}</p>

        <div className="space-y-2.5">
          <a
            href={buildWhatsAppUrl(shareText)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between w-full px-4 py-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-medium transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <MessageCircle className="w-4 h-4" />
              Share on WhatsApp
            </span>
            <ExternalLink className="w-4 h-4 opacity-80" />
          </a>

          <button
            type="button"
            onClick={() =>
              copyText(
                'instagram',
                `${title} · ${subtitle} — Shop @${BRAND_INFO.instagramHandle} (${url})`
              )
            }
            className="flex items-center justify-between w-full px-4 py-3 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#1D132B] hover:border-[#6D11B8] dark:hover:border-[#9D4EDD] text-[#0D0814] dark:text-[#F7F1FF] text-sm font-medium transition-colors"
          >
            <span>
              {copied === 'instagram'
                ? 'Copied caption for Instagram!'
                : 'Copy Caption for Instagram Story / Post'}
            </span>
            {copied === 'instagram' ? (
              <Check className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
            ) : (
              <Copy className="w-4 h-4 text-[#5A4970] dark:text-[#B4A3CC]" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              copyText(
                'tiktok',
                `${title} from ${BRAND_INFO.tiktokHandle} 🔥 ${url}`
              )
            }
            className="flex items-center justify-between w-full px-4 py-3 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#1D132B] hover:border-[#6D11B8] dark:hover:border-[#9D4EDD] text-[#0D0814] dark:text-[#F7F1FF] text-sm font-medium transition-colors"
          >
            <span>
              {copied === 'tiktok'
                ? 'Copied caption for TikTok!'
                : 'Copy Caption for TikTok'}
            </span>
            {copied === 'tiktok' ? (
              <Check className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
            ) : (
              <Copy className="w-4 h-4 text-[#5A4970] dark:text-[#B4A3CC]" />
            )}
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="flex items-center justify-between w-full px-4 py-3 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B] text-[#0D0814] dark:text-[#F7F1FF] text-sm font-medium transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <Share2 className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
              {copied === 'link' ? 'Link Copied to Clipboard' : 'Copy Direct Link / Share'}
            </span>
            {copied === 'link' && (
              <Check className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
