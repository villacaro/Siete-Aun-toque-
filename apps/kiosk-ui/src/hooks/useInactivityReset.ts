'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Hook de auto-reset por inactividad a los 15 segundos (estándar Kiosco de alto tráfico).
 * Reinicia al Hub principal y limpia la sesión vinculada del usuario para proteger su privacidad.
 */
export function useInactivityReset(params: {
  enabled: boolean;
  timeoutSeconds?: number;
  onTimeout: () => void;
}) {
  const timeoutSeconds = params.timeoutSeconds ?? 15;
  const [secondsLeft, setSecondsLeft] = useState(timeoutSeconds);
  const lastActivityRef = useRef(Date.now());
  const onTimeoutRef = useRef(params.onTimeout);
  onTimeoutRef.current = params.onTimeout;

  useEffect(() => {
    if (!params.enabled) {
      setSecondsLeft(timeoutSeconds);
      return;
    }

    lastActivityRef.current = Date.now();
    setSecondsLeft(timeoutSeconds);

    const resetTimer = () => {
      lastActivityRef.current = Date.now();
      setSecondsLeft(timeoutSeconds);
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'keydown',
      'click',
    ];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, timeoutSeconds - elapsed);
      setSecondsLeft(remaining);
      if (remaining === 0) {
        onTimeoutRef.current();
        lastActivityRef.current = Date.now();
      }
    }, 500);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      window.clearInterval(interval);
    };
  }, [params.enabled, timeoutSeconds]);

  return {
    secondsLeft,
    showWarning: params.enabled && secondsLeft <= 6 && secondsLeft > 0,
  };
}
