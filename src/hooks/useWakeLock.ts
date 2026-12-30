import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

export function useWakeLock(active: boolean) {
  const [isSupported] = useState(
    () => typeof navigator !== 'undefined' && 'wakeLock' in navigator
  );
  const [isLocked, setIsLocked] = useState(false);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  const requestLock = useCallback(async () => {
    if (!isSupported || !active) return;
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock) return;
      const sentinel = await nav.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setIsLocked(true);
    } catch {
      setIsLocked(false);
    }
  }, [active, isSupported]);

  const releaseLock = useCallback(async () => {
    if (sentinelRef.current && !sentinelRef.current.released) {
      try {
        await sentinelRef.current.release();
      } catch {
        // ignore
      }
    }
    sentinelRef.current = null;
    setIsLocked(false);
  }, []);

  useEffect(() => {
    if (active) {
      requestLock();
    } else {
      releaseLock();
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && active) {
        requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      releaseLock();
    };
  }, [active, requestLock, releaseLock]);

  return { isSupported, isLocked };
}
