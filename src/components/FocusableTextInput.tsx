import React, { useRef, useEffect, useState, forwardRef } from 'react';
import {
  TextInput,
  TextInputProps,
  StyleSheet,
} from 'react-native';
import { tokens } from '../theme/tokens';

type FocusableTextInputProps = TextInputProps & {
  autoFocus?: boolean;
};

const FocusableTextInput = forwardRef<React.ComponentRef<typeof TextInput>, FocusableTextInputProps>(
  ({ style, autoFocus, onFocus, onBlur, ...props }, ref) => {
    const [focused, setFocused] = useState(false);
    const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

    useEffect(() => {
      if (autoFocus && inputRef.current) {
        const timeout = setTimeout(() => {
          inputRef.current?.focus();
        }, 300);
        return () => clearTimeout(timeout);
      }
    }, [autoFocus]);

    const handleFocus: NonNullable<TextInputProps['onFocus']> = e => {
      setFocused(true);
      onFocus?.(e);
    };

    const handleBlur: NonNullable<TextInputProps['onBlur']> = e => {
      setFocused(false);
      onBlur?.(e);
    };

    return (
      <TextInput
        ref={(node: React.ComponentRef<typeof TextInput> | null) => {
          inputRef.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) (ref as React.RefObject<React.ComponentRef<typeof TextInput> | null>).current = node;
        }}
        {...props}
        focusable={true}
        onFocus={handleFocus}
        onBlur={handleBlur}
        style={[
          styles.input,
          style,
          { borderColor: focused ? tokens.color.accent : tokens.color.line },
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
