import type { AppMode } from '../components/WorldSwitcher';

export const ACTIVE_WORLD_STORAGE_KEY = 'aniverse_active_world';
export const ACTIVE_WORLD_SESSION_KEY = 'aniverse_session_world';
export const WORLD_PREFERENCE_LOCKED_KEY = 'aniverse_world_preference_locked';

const VALID_MODES: readonly AppMode[] = ['anime', 'music', 'books'];

export function isValidAppMode(value: unknown): value is AppMode {
  return typeof value === 'string' && (VALID_MODES as readonly string[]).includes(value);
}

/**
 * Resolves the initial AniVerse world mode on startup:
 * 1. Explicit URL handoff (`?world=books|anime|music`) or legacy `/book-tracker` path
 *    (persists the session mode and cleans the URL back to `/` so the main app stays on `/`).
 * 2. Active session storage (`sessionStorage`) for in-tab reload continuity, or explicit
 *    custom `options.storage` when an intentional preference lock exists.
 * 3. Default `'anime'` (Anime Tracker).
 *
 * Passive navigation into Book Tracker never permanently overrides the default landing page
 * across fresh app launches; any legacy unlocked `localStorage['aniverse_active_world']`
 * value is ignored and cleared on startup so the default landing page stays Anime Tracker.
 */
export function resolveInitialAppMode(options?: {
  location?: Pick<Location, 'pathname' | 'search' | 'hash'>;
  history?: Pick<History, 'replaceState'>;
  storage?: Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;
  sessionStorage?: Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;
}): AppMode {
  const loc = options?.location ?? (typeof window !== 'undefined' ? window.location : undefined);
  const hist = options?.history ?? (typeof window !== 'undefined' ? window.history : undefined);
  const localStore = options?.storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  const sessionStore =
    options?.sessionStorage ??
    (options?.storage
      ? options.storage
      : typeof sessionStorage !== 'undefined'
        ? sessionStorage
        : undefined);

  if (loc) {
    const params = new URLSearchParams(loc.search);
    const requestedWorld = params.get('world');
    const isLegacyBookTrackerPath =
      loc.pathname === '/book-tracker' || loc.pathname.startsWith('/book-tracker/');

    const handoffMode: AppMode | null = isValidAppMode(requestedWorld)
      ? requestedWorld
      : isLegacyBookTrackerPath
        ? 'books'
        : null;

    if (handoffMode) {
      try {
        sessionStore?.setItem(ACTIVE_WORLD_SESSION_KEY, handoffMode);
      } catch {
        // Ignore storage restrictions
      }

      if (hist && typeof hist.replaceState === 'function') {
        params.delete('world');
        const remainingQuery = params.toString();
        const targetPath = isLegacyBookTrackerPath ? '/' : loc.pathname || '/';
        const cleanUrl = `${targetPath}${remainingQuery ? `?${remainingQuery}` : ''}${loc.hash || ''}`;
        try {
          hist.replaceState(null, '', cleanUrl);
        } catch {
          // Ignore history errors in restricted frames
        }
      }

      return handoffMode;
    }
  }

  // Only honor persistent localStorage if an explicit user startup preference lock is set,
  // or if a test explicitly supplied a custom `storage` mock without `sessionStorage`.
  try {
    const isPreferenceLocked = localStore?.getItem(WORLD_PREFERENCE_LOCKED_KEY) === '1';
    if (isPreferenceLocked) {
      const savedLocked = localStore?.getItem(ACTIVE_WORLD_STORAGE_KEY);
      if (isValidAppMode(savedLocked)) {
        return savedLocked;
      }
    } else if (localStore?.getItem(ACTIVE_WORLD_STORAGE_KEY)) {
      // Clean up legacy passive localStorage state from earlier builds that hijacked default startup
      localStore.removeItem?.(ACTIVE_WORLD_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }

  try {
    const sessionSaved = sessionStore?.getItem(ACTIVE_WORLD_SESSION_KEY);
    if (isValidAppMode(sessionSaved)) {
      return sessionSaved;
    }
  } catch {
    // Ignore storage restrictions
  }

  return 'anime';
}

export function persistAppMode(
  mode: AppMode,
  storage?: Pick<Storage, 'setItem'> & Partial<Pick<Storage, 'getItem' | 'removeItem'>>
): void {
  const sessionStore =
    storage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : undefined);
  try {
    sessionStore?.setItem(ACTIVE_WORLD_SESSION_KEY, mode);
  } catch {
    // Ignore storage restrictions
  }

  if (!storage && typeof localStorage !== 'undefined') {
    try {
      if (localStorage.getItem(WORLD_PREFERENCE_LOCKED_KEY) === '1') {
        localStorage.setItem(ACTIVE_WORLD_STORAGE_KEY, mode);
      } else if (localStorage.getItem(ACTIVE_WORLD_STORAGE_KEY)) {
        localStorage.removeItem(ACTIVE_WORLD_STORAGE_KEY);
      }
    } catch {
      // Ignore storage restrictions
    }
  }
}

const LEGACY_BOOK_TRACKER_CACHE_PATTERN = /^(workbox-|book-tracker|aniverse-book-tracker)/i;

/**
 * Safely retires obsolete standalone `/book-tracker/` service worker registrations
 * and deletes ONLY their associated Workbox/Book Tracker SW caches.
 * Never unregisters unrelated service workers and never touches IndexedDB or localStorage.
 */
export async function retireLegacyBookTrackerServiceWorker(): Promise<{
  unregisteredScopes: string[];
  deletedCaches: string[];
}> {
  const unregisteredScopes: string[] = [];
  const deletedCaches: string[] = [];

  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { unregisteredScopes, deletedCaches };
  }

  try {
    if ('serviceWorker' in navigator && typeof navigator.serviceWorker.getRegistrations === 'function') {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        try {
          const scopePath = new URL(reg.scope, window.location.origin).pathname;
          if (scopePath === '/book-tracker' || scopePath.startsWith('/book-tracker/')) {
            const ok = await reg.unregister();
            if (ok) {
              unregisteredScopes.push(reg.scope);
            }
          }
        } catch {
          // Ignore malformed registration scopes
        }
      }
    }
  } catch {
    // Ignore service worker lookup errors in restricted contexts
  }

  try {
    if ('caches' in window && typeof window.caches?.keys === 'function') {
      const keys = await window.caches.keys();
      for (const key of keys) {
        if (LEGACY_BOOK_TRACKER_CACHE_PATTERN.test(key)) {
          const deleted = await window.caches.delete(key);
          if (deleted) {
            deletedCaches.push(key);
          }
        }
      }
    }
  } catch {
    // Ignore Cache Storage errors in restricted contexts
  }

  return { unregisteredScopes, deletedCaches };
}
