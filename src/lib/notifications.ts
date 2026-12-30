import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NotificationOrderType } from '../types';

export const KAMOJ_NOTIFICATION_CHANNEL_ID = 'kamojek-order';
export const KAMOJ_NOTIFICATION_CHANNEL_NAME = 'KamOjek Order';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';
export type AudioReadinessState = 'ready' | 'needs_interaction' | 'unsupported';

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
const audioListeners = new Set<(status: AudioReadinessState) => void>();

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

function getAudioContextCtor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
}

export function getNotificationAudioStatus(): AudioReadinessState {
  if (isNativePlatform()) return 'ready';
  const Ctor = getAudioContextCtor();
  if (!Ctor) return 'unsupported';
  if (audioCtx && audioCtx.state === 'running') return 'ready';
  return 'needs_interaction';
}

function emitAudioStatus(): void {
  const status = getNotificationAudioStatus();
  audioListeners.forEach((cb) => cb(status));
}

export function subscribeAudioStatusChange(
  listener: (status: AudioReadinessState) => void
): () => void {
  audioListeners.add(listener);
  listener(getNotificationAudioStatus());
  return () => {
    audioListeners.delete(listener);
  };
}

/**
 * Unlocks WebAudio inside a user gesture so browser autoplay policies allow
 * subsequent order sound chimes to play reliably.
 */
export async function unlockNotificationAudio(): Promise<boolean> {
  const Ctor = getAudioContextCtor();
  if (!Ctor) {
    emitAudioStatus();
    return false;
  }
  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    if (audioCtx.state === 'running') {
      // Prime audio pipeline silently within gesture on iOS/Android WebView
      const buffer = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(audioCtx.destination);
      src.start(0);
    }
    emitAudioStatus();
    return audioCtx.state === 'running';
  } catch {
    emitAudioStatus();
    return false;
  }
}

export function registerFirstInteractionAudioUnlock(): () => void {
  if (typeof window === 'undefined' || isNativePlatform()) return () => {};
  const handleGesture = () => {
    unlockNotificationAudio()
      .then((ok) => {
        if (ok) cleanup();
      })
      .catch(() => {});
  };
  const cleanup = () => {
    window.removeEventListener('pointerdown', handleGesture, true);
    window.removeEventListener('keydown', handleGesture, true);
    window.removeEventListener('touchstart', handleGesture, true);
  };
  window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true });
  window.addEventListener('keydown', handleGesture, { capture: true, passive: true });
  window.addEventListener('touchstart', handleGesture, { capture: true, passive: true });
  return cleanup;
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
  await unlockNotificationAudio();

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

/**
 * Custom synthesized short two-tone KamOjek "ding-dong" order chime (~0.68s).
 * 100% WebAudio synthesis (zero copyrighted audio assets).
 */
export async function playNotificationChime(): Promise<boolean> {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return false;
  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    if (audioCtx.state !== 'running') {
      emitAudioStatus();
      return false;
    }

    const ctx = audioCtx;
    const now = ctx.currentTime + 0.01;

    // Two-note KamOj motif: G5 -> C6 with warm harmonic shimmer (~0.68s total)
    const motif = [
      { freq: 783.99, harmonic: 1567.98, start: 0, dur: 0.24, peak: 0.18 },
      { freq: 1046.5, harmonic: 2093.0, start: 0.19, dur: 0.46, peak: 0.22 },
    ];

    motif.forEach(({ freq, harmonic, start, dur, peak }) => {
      const mainOsc = ctx.createOscillator();
      const overtoneOsc = ctx.createOscillator();
      const mainGain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      mainOsc.type = 'triangle';
      mainOsc.frequency.setValueAtTime(freq, now + start);

      overtoneOsc.type = 'sine';
      overtoneOsc.frequency.setValueAtTime(harmonic, now + start);

      mainGain.gain.setValueAtTime(0.0001, now + start);
      mainGain.gain.exponentialRampToValueAtTime(peak, now + start + 0.018);
      mainGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

      overtoneGain.gain.setValueAtTime(0.0001, now + start);
      overtoneGain.gain.exponentialRampToValueAtTime(peak * 0.28, now + start + 0.012);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur * 0.72);

      mainOsc.connect(mainGain);
      overtoneOsc.connect(overtoneGain);
      mainGain.connect(ctx.destination);
      overtoneGain.connect(ctx.destination);

      mainOsc.start(now + start);
      overtoneOsc.start(now + start);
      mainOsc.stop(now + start + dur + 0.03);
      overtoneOsc.stop(now + start + dur + 0.03);
    });

    emitAudioStatus();
    return true;
  } catch {
    emitAudioStatus();
    return false;
  }
}

export async function triggerNotificationVibration(): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      await Haptics.notification({ type: NotificationType.Success });
      window.setTimeout(() => {
        Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
      }, 140);
      return true;
    } catch {
      try {
        await Haptics.vibrate({ duration: 150 });
        return true;
      } catch {
        // Fallback to browser vibrate below if available
      }
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      return navigator.vibrate([90, 55, 130]);
    } catch {
      return false;
    }
  }

  return false;
}

export async function dispatchOrderNotification(
  payload: SystemNotificationPayload
): Promise<{
  channel: 'native' | 'web' | 'in_app_only';
  soundPlayed: boolean;
  vibrated: boolean;
}> {
  let soundPlayed = false;
  let vibrated = false;

  if (payload.soundEnabled !== false) {
    soundPlayed = await playNotificationChime();
  }
  if (payload.vibrateEnabled !== false) {
    vibrated = await triggerNotificationVibration();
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
        return { channel: 'native', soundPlayed, vibrated };
      }
    } catch {
      // Fallback to in-app notification banner
    }
    return { channel: 'in_app_only', soundPlayed, vibrated };
  }

  if (isWebNotificationSupported() && Notification.permission === 'granted') {
    try {
      new Notification(payload.title, {
        body: formattedBody,
        tag: payload.orderId || 'kamojek-order',
        icon: '/favicon.ico',
      });
      return { channel: 'web', soundPlayed, vibrated };
    } catch {
      // Fallback to in-app notification banner (e.g., mobile Chrome without SW)
    }
  }

  return { channel: 'in_app_only', soundPlayed, vibrated };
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
