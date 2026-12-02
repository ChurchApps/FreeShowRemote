import React, { useRef, useState } from 'react';
import { Animated, Pressable, StyleProp, ViewStyle } from 'react-native';

import { tokens } from '../theme/tokens';
import { getDeviceType } from '../utils/navigationUtils';

interface TVFocusableProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  hasTVPreferredFocus?: boolean;
  disabled?: boolean;
  containerStyle?: ViewStyle;
  /** Corner radius of the focus ring, in px. */
  focusRadius?: number;
  /** Colour of the focus ring; use a light one on top of accent or danger fills. */
  ringColor?: string;
  /** Scale applied while focused. */
  focusScale?: number;
  delayLongPress?: number;
}

/**
 * Focus ring for D-pad navigation. Wraps its children in a Pressable and draws
 * a 3px accent ring plus a small scale-up while focused.
 */
const TVFocusable: React.FC<TVFocusableProps> = ({
  children,
  style,
  onPress,
  onLongPress,
  onFocus,
  onBlur,
  hasTVPreferredFocus = false,
  containerStyle = {},
  disabled = false,
  focusRadius = 18,
  focusScale = 1.04,
  ringColor = tokens.color.accent,
  delayLongPress,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const [focused, setFocused] = useState(false);

  const handleFocus = () => {
    setFocused(true);
    Animated.spring(scaleAnim, {
      toValue: focusScale,
      useNativeDriver: true,
      speed: 28,
      bounciness: 3,
    }).start();
    onFocus?.();
  };

  const handleBlur = () => {
    setFocused(false);
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 3,
    }).start();
    onBlur?.();
  };

  const isTV = getDeviceType().isTV;
  if (isTV === false) {
    return children as React.ReactElement;
  }

  return (
    <Animated.View
      style={[
        { transform: [{ scale: scaleAnim }] },
        containerStyle,
      ]}
    >
      <Pressable
        style={style}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={delayLongPress}
        focusable={!disabled}
        hasTVPreferredFocus={hasTVPreferredFocus}
        onFocus={handleFocus}
        onBlur={handleBlur}
        disabled={disabled}
      >
        {children}
        {focused && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: focusRadius,
              borderWidth: 3,
              borderColor: ringColor,
            }}
          />
        )}
      </Pressable>
    </Animated.View>
  );
};

export default TVFocusable;
