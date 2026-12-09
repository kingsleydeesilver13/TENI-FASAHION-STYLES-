import { useCallback, useEffect, useState } from 'react';
import { subscribeDeviceNotifications } from '../lib/firestoreStore.ts';
import type { DeviceNotification } from '../types.ts';

const ENABLED_STORAGE_KEY = 'tfs_device_alerts_enabled';
const LAST_SEEN_STORAGE_KEY = 'tfs_last_seen_notif_id';

export type AlertPermissionState = NotificationPermission | 'unsupported';

async function getSwRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

async function registerBackgroundDropSync() {
  const reg = await getSwRegistration();
  if (!reg) return;
  try {
    const periodicSync = (
      reg as unknown as {
        periodicSync?: { register: (tag: string, opts: { minInterval: number }) => Promise<void> };
      }
    ).periodicSync;
    if (periodicSync && typeof periodicSync.register === 'function') {
      // Lightweight check using minimal data every ~6 hours when supported
      await periodicSync.register('tfs-drop-sync', {
        minInterval: 6 * 60 * 60 * 1000,
      });
    }
  } catch {
    // Periodic Background Sync is optional and browser-gated; foreground/SW push still works
  }
}

export async function dispatchDeviceNotification(notif: {
  id: string;
  title: string;
  body: string;
  url?: string;
}): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const reg = await getSwRegistration();
  if (reg && reg.active) {
    reg.active.postMessage({
      type: 'SHOW_NOTIFICATION',
      notification: notif,
    });
    return;
  }
  if (reg && typeof reg.showNotification === 'function') {
    await reg.showNotification(notif.title, {
      body: notif.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: `tfs-${notif.id}`,
      data: { url: notif.url || '/#shop' },
    });
    return;
  }
  new Notification(notif.title, {
    body: notif.body,
    icon: '/pwa-192x192.png',
    tag: `tfs-${notif.id}`,
  });
}

export function useDeviceNotifications() {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<AlertPermissionState>(
    supported ? Notification.permission : 'unsupported'
  );
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      if (!supported) return false;
      return (
        Notification.permission === 'granted' &&
        localStorage.getItem(ENABLED_STORAGE_KEY) !== 'false'
      );
    } catch {
      return false;
    }
  });
  const [notifications, setNotifications] = useState<DeviceNotification[]>([]);
  const [enabling, setEnabling] = useState(false);

  const markSeen = useCallback(async (id: string) => {
    try {
      localStorage.setItem(LAST_SEEN_STORAGE_KEY, id);
    } catch {
      // Ignore storage error
    }
    const reg = await getSwRegistration();
    reg?.active?.postMessage({ type: 'MARK_SEEN', id });
  }, []);

  const maybeNotifyLatest = useCallback(
    async (list: DeviceNotification[]) => {
      if (!supported || !enabled || Notification.permission !== 'granted' || list.length === 0) {
        return;
      }
      const newest = list[0];
      let lastSeen: string | null = null;
      try {
        lastSeen = localStorage.getItem(LAST_SEEN_STORAGE_KEY);
      } catch {
        lastSeen = null;
      }

      if (!lastSeen) {
        // First load after enabling: record newest ID without re-alerting old broadcasts
        await markSeen(newest.id);
        return;
      }

      if (lastSeen !== newest.id) {
        await markSeen(newest.id);
        await dispatchDeviceNotification({
          id: newest.id,
          title: newest.title,
          body: newest.body,
          url: newest.url,
        });
      }
    },
    [supported, enabled, markSeen]
  );

  // Subscribe to real-time Firestore broadcasts AND tiny server fallback polling
  useEffect(() => {
    const unsub = subscribeDeviceNotifications((list) => {
      if (list.length > 0) {
        setNotifications(list);
        void maybeNotifyLatest(list);
      }
    });

    const pollServerLatest = async () => {
      try {
        const res = await fetch('/api/notifications/latest', { cache: 'no-store' });
        if (!res.ok) return;
        const json = (await res.json()) as { notification?: DeviceNotification | null };
        if (json.notification) {
          setNotifications((prev) => {
            if (prev.some((n) => n.id === json.notification!.id)) return prev;
            return [json.notification!, ...prev];
          });
          void maybeNotifyLatest([json.notification]);
        }
      } catch {
        // Offline
      }
    };

    void pollServerLatest();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pollServerLatest();
      }
    }, 60 * 1000);

    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [maybeNotifyLatest]);

  useEffect(() => {
    if (enabled && permission === 'granted') {
      void registerBackgroundDropSync();
    }
  }, [enabled, permission]);

  const enableAlerts = async (): Promise<{ ok: boolean; message: string }> => {
    if (!supported) {
      return {
        ok: false,
        message: 'Device notifications are not supported on this browser.',
      };
    }
    setEnabling(true);
    try {
      const result =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') {
        setEnabled(false);
        return {
          ok: false,
          message:
            result === 'denied'
              ? 'Notifications are blocked in browser settings. Enable notifications for this site to receive TFS drop alerts.'
              : 'Notification permission was dismissed.',
        };
      }
      try {
        localStorage.setItem(ENABLED_STORAGE_KEY, 'true');
        if (notifications[0]?.id) {
          await markSeen(notifications[0].id);
        }
      } catch {
        // Ignore storage
      }
      setEnabled(true);
      await registerBackgroundDropSync();
      await dispatchDeviceNotification({
        id: `welcome-${Date.now()}`,
        title: 'TFS Drop Alerts Active',
        body: 'You will now receive new arrival, restock, and seasonal alerts from Teni Fashion Styles.',
        url: '/#shop',
      });
      return {
        ok: true,
        message: 'Device notifications enabled! You will be alerted on new drops.',
      };
    } finally {
      setEnabling(false);
    }
  };

  const disableAlerts = () => {
    try {
      localStorage.setItem(ENABLED_STORAGE_KEY, 'false');
    } catch {
      // Ignore storage
    }
    setEnabled(false);
  };

  return {
    supported,
    permission,
    enabled,
    enabling,
    notifications,
    enableAlerts,
    disableAlerts,
  };
}
