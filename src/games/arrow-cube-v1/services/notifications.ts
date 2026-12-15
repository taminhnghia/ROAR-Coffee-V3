/**
 * Smart PWA & Browser Notification Reminder Service
 * Uses active Service Worker registration when available (Android/Desktop PWA),
 * falling back cleanly to the Web Notifications API.
 */

export type NotificationStatus = 'granted' | 'denied' | 'default' | 'unsupported';

const LAST_REMINDER_DATE_KEY = 'ap3d_last_reminder_notified_date';

export function getNotificationStatus(): NotificationStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as NotificationStatus;
}

export async function requestNotificationPermission(): Promise<NotificationStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    if (Notification.permission === 'granted') return 'granted';
    const result = await Notification.requestPermission();
    return result as NotificationStatus;
  } catch {
    return 'denied';
  }
}

export async function dispatchGameNotification(
  title: string,
  body: string,
  tag = 'arrow-puzzle-3d-reminder'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fall back to window Notification constructor
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export function markReminderSentToday(todayKey: string): void {
  try {
    localStorage.setItem(LAST_REMINDER_DATE_KEY, todayKey);
  } catch {
    // Ignore storage error
  }
}

export function wasReminderSentToday(todayKey: string): boolean {
  try {
    return localStorage.getItem(LAST_REMINDER_DATE_KEY) === todayKey;
  } catch {
    return false;
  }
}
