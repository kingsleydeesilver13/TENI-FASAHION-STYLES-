import { useState } from 'react';
import { Bell, BellOff, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import type { AlertPermissionState } from '../hooks/useDeviceNotifications.ts';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'drawer' | 'footer';
}

export function PWAInstallButton({ variant = 'hero' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'drawer'
      ? 'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#6D11B8] hover:bg-[#550A94] transition-colors'
      : variant === 'footer'
        ? 'inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D11B8] dark:text-[#C77DFF] hover:underline'
        : 'inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-[#6D11B8]/35 dark:border-[#9D4EDD]/40 bg-white/85 dark:bg-[#140D1E]/85 hover:border-[#6D11B8] text-[#0D0814] dark:text-[#F7F1FF] text-sm font-medium transition-colors whitespace-nowrap';

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={buttonClass}>
        <span className="inline-flex items-center gap-2">
          <Download className="w-4 h-4 text-current" />
          <span>{isInstallable ? 'Install TFS App' : 'Download TFS App'}</span>
        </span>
        {variant === 'drawer' && <span className="text-[11px] opacity-90">Offline Ready</span>}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F3EAFF] dark:bg-[#1D132B] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
                </div>
                <div>
                  <h3
                    id="pwa-guide-title"
                    className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    Download TFS App
                  </h3>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                    Add Teni Fashion Styles to your home screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-[#5A4970] dark:text-[#B4A3CC] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm text-[#3E2F54] dark:text-[#CFC0E3] space-y-2 list-decimal pl-5">
                <li>
                  Tap the <strong>Share</strong> icon in your Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> — launch TFS anytime like a native app with drop alerts.
                </li>
              </ol>
            ) : (
              <ol className="text-sm text-[#3E2F54] dark:text-[#CFC0E3] space-y-2 list-decimal pl-5">
                <li>
                  Open this page in Chrome, Edge, or Samsung Internet (outside embedded frames).
                </li>
                <li>
                  Tap the browser menu <strong>⋮</strong> or address-bar <strong>Install App</strong> icon.
                </li>
                <li>
                  Tap <strong>Install / Add to Home Screen</strong> to use TFS offline with low-data drop notifications.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}

interface DeviceAlertButtonProps {
  supported: boolean;
  permission: AlertPermissionState;
  enabled: boolean;
  enabling: boolean;
  onEnable: () => Promise<{ ok: boolean; message: string }>;
  onDisable: () => void;
  onStatusMessage?: (msg: string) => void;
  compact?: boolean;
}

export function DeviceAlertButton({
  supported,
  permission,
  enabled,
  enabling,
  onEnable,
  onDisable,
  onStatusMessage,
  compact = false,
}: DeviceAlertButtonProps) {
  if (!supported) return null;

  const handleToggle = async () => {
    if (enabled && permission === 'granted') {
      onDisable();
      onStatusMessage?.('Device drop alerts paused.');
      return;
    }
    const res = await onEnable();
    onStatusMessage?.(res.message);
  };

  return (
    <button
      type="button"
      disabled={enabling}
      onClick={() => void handleToggle()}
      className={
        compact
          ? `inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
              enabled
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-[#6D11B8] dark:text-[#C77DFF] hover:underline'
            }`
          : `inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-colors ${
              enabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-[#6D11B8]/35 dark:border-[#9D4EDD]/40 bg-white/85 dark:bg-[#0B0711]/85 text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8]'
            }`
      }
    >
      {enabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
      <span>
        {enabling
          ? 'Activating...'
          : enabled
            ? 'Device Drop Alerts On'
            : permission === 'denied'
              ? 'Alerts Blocked in Browser'
              : 'Get Device Drop Alerts'}
      </span>
    </button>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode — Viewing cached TFS catalog.</span>
    </div>
  );
}
