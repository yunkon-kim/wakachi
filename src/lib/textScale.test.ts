import { describe, expect, it } from 'vitest';
import { parseTextScale } from '@/lib/textScale';

describe('textScale helpers', () => {
  it('parses valid text scale values and defaults to normal', () => {
    expect(parseTextScale('large')).toBe('large');
    expect(parseTextScale('normal')).toBe('normal');
    expect(parseTextScale(null)).toBe('normal');
    expect(parseTextScale('xlarge')).toBe('normal');
  });
});
