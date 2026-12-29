export type TipSegment = { type: 'text'; value: string } | { type: 'pause' };

export interface TipFormatOptions {
  showSpacing: boolean;
  showPause: boolean;
}

export const TIP_PAUSE_TOKEN = ' [쉼] ';

const JP_INTER_SPACE_PATTERN =
  /([\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbf々、。？]) +(?=[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbf々])/g;

function applySpacing(value: string, showSpacing: boolean): string {
  if (showSpacing) {
    return value;
  }
  return value.replace(JP_INTER_SPACE_PATTERN, '$1');
}

/**
 * Parses tip or pronunciation prose into plain text and speaking-pause segments.
 * Only " [쉼] " is treated as a breath pause; slashes such as "구급/소방",
 * "月/火/水/木/金", or "A / B" remain untouched text.
 */
export function parseTipSegments(text: string, options: TipFormatOptions): TipSegment[] {
  if (!options.showPause) {
    const collapsed = text.replaceAll(TIP_PAUSE_TOKEN, ' ');
    return [{ type: 'text', value: applySpacing(collapsed, options.showSpacing) }];
  }

  const parts = text.split(TIP_PAUSE_TOKEN);
  const segments: TipSegment[] = [];

  for (let i = 0; i < parts.length; i += 1) {
    const formatted = applySpacing(parts[i], options.showSpacing);
    if (formatted.length > 0) {
      segments.push({ type: 'text', value: formatted });
    }
    if (i < parts.length - 1) {
      segments.push({ type: 'pause' });
    }
  }

  return segments;
}
