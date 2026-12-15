/**
 * Forces a fresh network reload to the homepage (or target path),
 * updating any active Service Worker, clearing stale Workbox caches
 * when online, and bypassing stale HTML disk/CDN caches.
 */
let refreshingInFlight = false;

export async function hardRefreshToHome(homePath = '/'): Promise<void> {
  if (typeof window === 'undefined' || refreshingInFlight) return;
  refreshingInFlight = true;

  const normalizedPath = homePath.startsWith('/') ? homePath : `/${homePath}`;
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;

  if (isOnline) {
    // 1. Trigger Service Worker update & activate waiting worker immediately (bounded to 1s)
    const swUpdateTask = (async () => {
      try {
        if ('serviceWorker' in navigator) {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(
            registrations.map(async (reg) => {
              try {
                await reg.update();
              } catch {
                // ignore update failure
              }
              if (reg.waiting) {
                try {
                  reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                } catch {
                  // ignore postMessage failure
                }
              }
            })
          );
        }
      } catch {
        // ignore SW errors
      }
    })();

    // 2. Purge Cache Storage entries (Workbox precache / HTML cache) so new bundles load cleanly
    const cachePurgeTask = (async () => {
      try {
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((key) => window.caches.delete(key).catch(() => false)));
        }
      } catch {
        // ignore Cache Storage errors
      }
    })();

    await Promise.race([
      Promise.allSettled([swUpdateTask, cachePurgeTask]),
      new Promise((resolve) => window.setTimeout(resolve, 1100)),
    ]);

    // 3. Bust HTTP / CDN / iOS PWA cache cleanly; index.html immediately strips ?_refresh=... on load
    const sep = normalizedPath.includes('?') ? '&' : '?';
    window.location.assign(`${normalizedPath}${sep}_refresh=${Date.now()}`);
    return;
  }

  // Offline fallback: navigate without busting offline cache
  window.location.assign(normalizedPath);
}
