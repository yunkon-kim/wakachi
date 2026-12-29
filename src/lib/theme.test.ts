import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveInitialTheme, subscribeTheme } from '@/lib/theme';

describe('theme helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it('prefers valid stored theme over system preference', () => {
    expect(resolveInitialTheme('dark', false)).toBe('dark');
    expect(resolveInitialTheme('light', true)).toBe('light');
  });

  it('falls back to system preference when storage is empty or invalid', () => {
    expect(resolveInitialTheme(null, true)).toBe('dark');
    expect(resolveInitialTheme(null, false)).toBe('light');
    expect(resolveInitialTheme('sepia', true)).toBe('dark');
    expect(resolveInitialTheme('', false)).toBe('light');
  });

  it('subscribes to storage and OS color-scheme changes and cleans up both', () => {
    const addWindowListener = vi.fn();
    const removeWindowListener = vi.fn();
    const addMediaListener = vi.fn();
    const removeMediaListener = vi.fn();

    vi.stubGlobal('window', {
      addEventListener: addWindowListener,
      removeEventListener: removeWindowListener,
      matchMedia: vi.fn().mockReturnValue({
        addEventListener: addMediaListener,
        removeEventListener: removeMediaListener,
      }),
    });

    const callback = vi.fn();
    const unsubscribe = subscribeTheme(callback);

    expect(addWindowListener).toHaveBeenCalledWith('storage', callback);
    expect(addMediaListener).toHaveBeenCalledWith('change', callback);

    const mediaChangeHandler = addMediaListener.mock.calls[0][1] as () => void;
    mediaChangeHandler();
    expect(callback).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(removeWindowListener).toHaveBeenCalledWith('storage', callback);
    expect(removeMediaListener).toHaveBeenCalledWith('change', callback);
  });
});
