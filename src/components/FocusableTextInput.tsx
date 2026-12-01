import React, { useRef, useEffect, forwardRef } from 'react';
import {
  Animated,
  TextInput,
  TextInputProps,
  StyleSheet,
  NativeSyntheticEvent,
  TextInputFocusEventData,
} from 'react-native';
import { motion } from '../theme/motion';
import { tokens } from '../theme/tokens';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput) as React.ComponentType<any>;

type FocusableTextInputProps = TextInputProps & {
  autoFocus?: boolean;
};

const FocusableTextInput = forwardRef<TextInput, FocusableTextInputProps>(
  ({ style, autoFocus, onFocus, onBlur, ...props }, ref) => {
    const focus = useRef(new Animated.Value(0)).current;
    const borderColor = focus.interpolate({ inputRange: [0, 1], outputRange: [tokens.color.line, tokens.color.accent] });
    const animateTo = (toValue: number) =>
      // Colour is not supported by the native driver.
      Animated.timing(focus, { toValue, duration: motion.duration.fast, easing: motion.easing.out, useNativeDriver: false }).start();
    const inputRef = useRef<TextInput>(null);

    useEffect(() => {
      if (autoFocus && inputRef.current) {
        const timeout = setTimeout(() => {
          inputRef.current?.focus();
        }, 300);
        return () => clearTimeout(timeout);
      }
    }, [autoFocus]);

    const handleFocus = (e: NativeSyntheticEvent<TextInputFocusEventData>) => {
      animateTo(1);
      onFocus?.(e);
    };

    const handleBlur = (e: NativeSyntheticEvent<TextInputFocusEventData>) => {
      animateTo(0);
      onBlur?.(e);
    };

    return (
      <AnimatedTextInput
        ref={(node: TextInput | null) => {
          inputRef.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) (ref as React.MutableRefObject<TextInput | null>).current = node;
        }}
        {...props}
        focusable={true}
        onFocus={handleFocus}
        onBlur={handleBlur}
        style={[
          styles.input,
          style,
          { borderColor },
        ]}
      />
    );
  }
);

const styles = StyleSheet.create({
  input: {
    height: 48,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.surface2,
    borderWidth: 2,
    borderColor: tokens.color.line,
    color: tokens.color.ink,
    fontSize: 16,
    paddingHorizontal: 18,
  },
});

export default FocusableTextInput;
