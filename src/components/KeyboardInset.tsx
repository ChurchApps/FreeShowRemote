import React, { useEffect, useState } from 'react';
import { Dimensions, Keyboard, StyleProp, View, ViewStyle } from 'react-native';

/**
 * How far the on-screen keyboard covers the bottom of the window. Edge-to-edge Android doesn't resize the
 * window for the keyboard, so anything with a text field has to lift itself by this much.
 */
export const useKeyboardInset = (): number => {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', event => {
      const covered = Dimensions.get('window').height - event.endCoordinates.screenY;
      setInset(Math.max(0, Math.round(covered)));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
};

/** Fills its parent and ends above the keyboard, so inputs and buttons are never hidden behind it. */
const KeyboardInset: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({ children, style }) => {
  const inset = useKeyboardInset();
  return <View style={[{ flex: 1, paddingBottom: inset }, style]}>{children}</View>;
};

export default KeyboardInset;
