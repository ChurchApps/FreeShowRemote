import { Dimensions, Platform } from 'react-native';

export interface DeviceType {
  isTV: boolean;
  isTablet: boolean;
  isPhone: boolean;
}

export const getDeviceType = (): DeviceType => {
  const screenWidth = Dimensions.get('window').width;
  const isTV = Platform.isTV;
  const isTablet = screenWidth >= 768 && !isTV;
  const isPhone = !isTV && !isTablet;

  return {
    isTV,
    isTablet,
    isPhone,
  };
};

/**
 * Phone layout switch, robust against phone landscape widths.
 * Tablets stay at 768 or more on their smallest side.
 */
export const isPhoneLayout = (): boolean => {
  const { width, height } = Dimensions.get('window');
  return !Platform.isTV && Math.min(width, height) < 768;
};

/** Shared sizing for the tablet and TV screens (phones use their own layout). */
export const getWideLayout = () => {
  const tv = Platform.isTV;
  return tv
    ? { scale: 1.05, tv, padH: 20, padTop: 24, padBottom: 24 }
    : { scale: 1.15, tv, padH: 32, padTop: 24, padBottom: 120 };
};

export const getBottomPadding = (): number => {
  const isTV = getDeviceType().isTV;
  return isTV ? 40 : 120;
};
