import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleProp, Text, TextStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { motion } from '../theme/motion';

interface CrossfadeTextProps {
  /** Identifies the content; the text fades out and back in only when this changes. */
  contentKey: string;
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  minimumFontScale?: number;
}

/** Swaps text in place with a quick fade. It never changes its own size, so nothing around it moves. */
const CrossfadeText: React.FC<CrossfadeTextProps> = ({ contentKey, children, ...textProps }) => {
  const reduced = useReduceMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  // The key whose content is currently on screen; it lags contentKey only during the fade-out.
  const [shownKey, setShownKey] = useState(contentKey);
  const latest = useRef(children);
  const frozen = useRef(children);

  latest.current = children;
  if (shownKey === contentKey) frozen.current = children;

  useEffect(() => {
    if (shownKey === contentKey) {
      // Content is current: fade (back) in. A no-op when already fully visible.
      const fadeIn = Animated.timing(opacity, { toValue: 1, duration: motion.duration.base, easing: motion.ease.out, useNativeDriver: true });
      fadeIn.start();
      return () => fadeIn.stop();
    }
    if (reduced) {
      opacity.setValue(1);
      setShownKey(contentKey);
      return;
    }
    let cancelled = false;
    Animated.timing(opacity, { toValue: 0, duration: motion.duration.fast - 30, easing: motion.ease.out, useNativeDriver: true }).start(
      ({ finished }) => {
        if (cancelled || !finished) return;
        setShownKey(contentKey);
      }
    );
    return () => {
      cancelled = true;
    };
    // Only a change of key (or motion preference) should restart the fade, never a parent re-render.
  }, [contentKey, reduced, shownKey, opacity]);

  return (
    <Animated.View style={{ opacity }}>
      <Text {...textProps}>{shownKey === contentKey ? latest.current : frozen.current}</Text>
    </Animated.View>
  );
};

export default CrossfadeText;
