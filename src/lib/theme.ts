export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'wakachi:theme';

/**
 * Resolves the active theme from stored preference or system color scheme.
 */
export function resolveInitialTheme(stored: string | null, prefersDark: boolean): ThemeMode {
  if (stored === 'dark' || stored === 'light') {
    return stored;
  }
  return prefersDark ? 'dark' : 'light';
}

const themeListeners = new Set<() => void>();

function notifyThemeListeners() {
  for (const listener of themeListeners) {
    listener();
  }
}

export function subscribeTheme(callback: () => void): () => void {
  themeListeners.add(callback);
  window.addEventListener('storage', callback);
  const mediaQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;
  if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', callback);
  }
  return () => {
    themeListeners.delete(callback);
    window.removeEventListener('storage', callback);
    if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
      mediaQuery.removeEventListener('change', callback);
    }
  };
}

export function readThemeSnapshot(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'light';
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    return resolveInitialTheme(stored, prefersDark);
  } catch {
    return 'light';
  }
}

export function setThemeMode(next: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', next === 'dark');
  }
  notifyThemeListeners();
}
