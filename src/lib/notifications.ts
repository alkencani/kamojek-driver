import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NotificationOrderType } from '../types';

export const KAMOJ_NOTIFICATION_CHANNEL_ID = 'kamojek-order';
export const KAMOJ_NOTIFICATION_CHANNEL_NAME = 'KamOjek Order';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface SystemNotificationPayload {
  title: string;
  body: string;
  orderId?: string;
  orderType?: NotificationOrderType;
  serviceLabel?: string;
  statusLabel?: string;
  soundEnabled?: boolean;
  vibrateEnabled?: boolean;
}

let channelEnsured = false;
let audioCtx: AudioContext | null = null;

function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function isWebNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function formatNotificationLine(payload: {
  orderId?: string;
  serviceLabel?: string;
  statusLabel?: string;
  body: string;
}): string {
  const meta = [payload.orderId, payload.serviceLabel, payload.statusLabel]
    .filter(Boolean)
    .join(' · ');
  if (!meta) return payload.body;
  return `${meta} — ${payload.body}`;
}

export async function ensureAndroidOrderChannel(): Promise<void> {
  if (!isNativeAndroid() || channelEnsured) return;
  try {
    await LocalNotifications.createChannel({
      id: KAMOJ_NOTIFICATION_CHANNEL_ID,
      name: KAMOJ_NOTIFICATION_CHANNEL_NAME,
      description: 'Notifikasi order baru dan perubahan status pesanan KamOjek.',
      importance: 5,
      visibility: 1,
      vibration: true,
      sound: 'default',
    });
    channelEnsured = true;
  } catch {
    // Fallback cleanly to in-app banner if channel creation fails
  }
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (!isWebNotificationSupported()) return 'unsupported';
  try {
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export async function requestAppNotificationPermission(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      await ensureAndroidOrderChannel();
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (!isWebNotificationSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const now = audioCtx.currentTime;
    const notes = [
      { freq: 659.25, start: 0, dur: 0.14 },
      { freq: 880, start: 0.12, dur: 0.22 },
    ];
    notes.forEach(({ freq, start, dur }) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.11, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });
  } catch {
    // Browser autoplay policies may block audio until user gesture
  }
}

export function triggerNotificationVibration(): void {
  if (typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // Ignore unsupported vibration API
  }
}

export async function dispatchOrderNotification(
  payload: SystemNotificationPayload
): Promise<'native' | 'web' | 'in_app_only'> {
  if (payload.soundEnabled !== false) {
    playNotificationChime();
  }
  if (payload.vibrateEnabled !== false) {
    triggerNotificationVibration();
  }

  const formattedBody = formatNotificationLine(payload);

  if (isNativePlatform()) {
    try {
      await ensureAndroidOrderChannel();
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'granted') {
        const numericId = Math.floor((Date.now() % 2000000000) + Math.random() * 100);
        await LocalNotifications.schedule({
          notifications: [
            {
              id: numericId,
              title: payload.title,
              body: formattedBody,
              channelId: KAMOJ_NOTIFICATION_CHANNEL_ID,
              schedule: { at: new Date(Date.now() + 200) },
              extra: {
                orderId: payload.orderId || '',
                orderType: payload.orderType || '',
                serviceLabel: payload.serviceLabel || '',
                statusLabel: payload.statusLabel || '',
              },
            },
          ],
        });
        return 'native';
      }
    } catch {
      // Fallback to in-app notification banner
    }
    return 'in_app_only';
  }

  if (isWebNotificationSupported() && Notification.permission === 'granted') {
    try {
      new Notification(payload.title, {
        body: formattedBody,
        tag: payload.orderId || 'kamojek-order',
        icon: '/favicon.ico',
      });
      return 'web';
    } catch {
      // Fallback to in-app notification banner (e.g., mobile Chrome without SW)
    }
  }

  return 'in_app_only';
}

export function subscribeNativeNotificationTap(
  onTap: (extra: { orderId?: string; orderType?: NotificationOrderType }) => void
): () => void {
  if (!isNativePlatform()) return () => {};
  let removeHandle: (() => Promise<void>) | null = null;
  let cancelled = false;

  LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const extra = (event?.notification?.extra || {}) as Record<string, unknown>;
    const orderId = typeof extra.orderId === 'string' && extra.orderId ? extra.orderId : undefined;
    const rawType = extra.orderType;
    const orderType: NotificationOrderType | undefined =
      rawType === 'ride' || rawType === 'food' || rawType === 'design' ? rawType : undefined;
    onTap({ orderId, orderType });
  })
    .then((handle) => {
      if (cancelled) {
        handle.remove().catch(() => {});
      } else {
        removeHandle = () => handle.remove();
      }
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    if (removeHandle) removeHandle().catch(() => {});
  };
}
