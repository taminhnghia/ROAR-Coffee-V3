import React from 'react';

const CHUNK_RELOAD_GUARD_KEY = 'roar_dynamic_import_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const msg = String((error as any)?.message || error || '');
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /ChunkLoadError/i.test(msg) ||
    /Loading chunk \d+ failed/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /Cannot read properties of null \(reading '(?:useRef|useState|useContext|useEffect|useMemo)'\)/i.test(msg) ||
    /Invalid hook call/i.test(msg)
  );
}

export function triggerGuardedChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(window.sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY) || '0');
    const now = Date.now();
    if (now - last > RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // ignore storage restrictions
  }
  return false;
}

async function retryImport<T>(loader: () => Promise<T>, maxRetries = 3): Promise<T> {
  const delays = [350, 800, 1500];
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await loader();
    } catch (err) {
      lastError = err;
      if (!isDynamicImportError(err) || attempt === maxRetries) {
        break;
      }
      await new Promise((resolve) => window.setTimeout(resolve, delays[attempt] ?? 1200));
    }
  }
  if (isDynamicImportError(lastError)) {
    triggerGuardedChunkReload();
  }
  throw lastError;
}

export function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(() => retryImport(loader));
}

export function lazyNamedWithRetry<
  T extends Record<string, any>,
  K extends keyof T
>(
  loader: () => Promise<T>,
  exportName: K
): React.LazyExoticComponent<T[K] extends React.ComponentType<any> ? T[K] : React.ComponentType<any>> {
  return React.lazy(async () => {
    const mod = await retryImport(loader);
    return { default: mod[exportName] };
  });
}
