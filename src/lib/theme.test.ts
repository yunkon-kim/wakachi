import { describe, expect, it } from 'vitest';
import { resolveInitialTheme } from '@/lib/theme';

describe('theme helpers', () => {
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
});
