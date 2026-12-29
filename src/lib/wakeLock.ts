export interface WakeLockSentinelLike {
  release(): Promise<void>;
}

/**
 * Requests a screen wake lock when supported so Big Text stays visible to staff.
 */
export async function requestScreenWakeLock(): Promise<WakeLockSentinelLike | null> {
  if (typeof navigator === 'undefined' || !navigator.wakeLock) {
    return null;
  }
  try {
    return await navigator.wakeLock.request('screen');
  } catch {
    return null;
  }
}
