export type TextScale = 'normal' | 'large';

export const TEXT_SCALE_STORAGE_KEY = 'wakachi:textScale';

/**
 * Parses a stored text scale preference safely.
 */
export function parseTextScale(raw: string | null): TextScale {
  return raw === 'large' ? 'large' : 'normal';
}

const textScaleListeners = new Set<() => void>();

function notifyTextScaleListeners() {
  for (const listener of textScaleListeners) {
    listener();
  }
}

export function subscribeTextScale(callback: () => void): () => void {
  textScaleListeners.add(callback);
  window.addEventListener('storage', callback);
  return () => {
    textScaleListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

export function readTextScaleSnapshot(): TextScale {
  if (typeof window === 'undefined') {
    return 'normal';
  }
  try {
    return parseTextScale(window.localStorage.getItem(TEXT_SCALE_STORAGE_KEY));
  } catch {
    return 'normal';
  }
}

export function setTextScale(next: TextScale): void {
  try {
    window.localStorage.setItem(TEXT_SCALE_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
  notifyTextScaleListeners();
}
