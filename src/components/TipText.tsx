import { Fragment } from 'react';
import { parseTipSegments } from '@/lib/tipFormat';

export interface TipTextProps {
  text: string;
  showSpacing: boolean;
  showPause: boolean;
}

export function InlinePauseBadge() {
  return (
    <span
      aria-label="잠깐 쉬어 읽기"
      title="말할 때 잠깐 쉬는 부분"
      className="mx-1 inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 align-middle text-xs leading-none font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
    >
      쉼
    </span>
  );
}

export function TipText({ text, showSpacing, showPause }: TipTextProps) {
  const segments = parseTipSegments(text, { showSpacing, showPause });

  return (
    <>
      {segments.map((segment, idx) =>
        segment.type === 'pause' ? (
          <InlinePauseBadge key={idx} />
        ) : (
          <Fragment key={idx}>{segment.value}</Fragment>
        )
      )}
    </>
  );
}
