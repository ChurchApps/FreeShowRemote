import React, { useEffect, useState } from 'react';
import { Dimensions, Keyboard, StyleProp, View, ViewStyle } from 'react-native';

// Edge-to-edge Android does not resize the window for the keyboard.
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

const KeyboardInset: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle>; enabled?: boolean }> = ({ children, style, enabled = true }) => {
  const inset = useKeyboardInset();
  return <View style={[{ flex: 1, paddingBottom: enabled ? inset : 0 }, style]}>{children}</View>;
};

export default KeyboardInset;
