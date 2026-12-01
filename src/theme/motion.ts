import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';

/** Shared motion values: short, ease-out, transform/opacity only. */
export const motion = {
  duration: { press: 110, fast: 160, base: 220, slow: 320 },
  easing: {
    out: Easing.bezier(0.22, 1, 0.36, 1),
    in: Easing.bezier(0.4, 0, 1, 1),
    inOut: Easing.bezier(0.4, 0, 0.2, 1),
  },
  spring: {
    press: { stiffness: 420, damping: 30, mass: 1 },
    settle: { stiffness: 260, damping: 26, mass: 1 },
  },
  pressScale: 0.97,
  enterOffset: 10,
  stagger: 45,
};

export const useReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
};
