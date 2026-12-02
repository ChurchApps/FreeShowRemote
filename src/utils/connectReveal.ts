import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Animated } from 'react-native';
import { motion } from '../theme/motion';

/**
 * Connecting to a computer sends the user to Screens. Tab switches are instant, so only that
 * hand-off asks the Screens content to fade in; switching tabs by hand never does.
 */
let count = 0;
const listeners = new Set<() => void>();

export const announceConnected = () => {
  count += 1;
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Opacity and lift for the Screens content; they animate once per announced connection. */
export const useConnectReveal = () => {
  const announced = useSyncExternalStore(subscribe, () => count);
  const progress = useRef(new Animated.Value(1)).current;
  const seen = useRef(announced);

  // Hide before the screen is painted, so the first visible frame is already the start of the fade.
  if (seen.current !== announced) {
    seen.current = announced;
    progress.setValue(0);
  }

  useEffect(() => {
    if (announced === 0) return;
    const animation = Animated.timing(progress, { toValue: 1, duration: motion.duration.reveal, delay: 60, easing: motion.ease.out, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [announced, progress]);

  return {
    opacity: progress,
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
  };
};
