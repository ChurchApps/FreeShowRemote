import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Animated } from 'react-native';
import { motion } from '../theme/motion';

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

export const useConnectReveal = () => {
  const announced = useSyncExternalStore(subscribe, () => count);
  const progress = useRef(new Animated.Value(1)).current;
  const seen = useRef(announced);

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
