import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

let sessionInterfaceIntroAnimated = false;

export const useAppLaunch = () => {
  const [isFirstLaunch, setIsFirstLaunch] = useState<boolean | null>(null);
  const [hasAnimated, setHasAnimated] = useState(false);

  useEffect(() => {
    const checkFirstLaunch = async () => {
      try {
        const hasLaunched = await AsyncStorage.getItem('hasLaunchedBefore');
        if (hasLaunched === null) {
          setIsFirstLaunch(true);
          await AsyncStorage.setItem('hasLaunchedBefore', 'true');
        } else {
          setIsFirstLaunch(false);
        }
      } catch {
        setIsFirstLaunch(false);
      }
    };

    checkFirstLaunch();
  }, []);

  const markAnimationComplete = () => {
    setHasAnimated(true);
  };

  const shouldInterfaceIntroAnimate = () => sessionInterfaceIntroAnimated === false;

  const markInterfaceIntroComplete = () => {
    sessionInterfaceIntroAnimated = true;
    setHasAnimated(true);
  };

  const shouldAnimate = () => {
    return isFirstLaunch === true && !hasAnimated;
  };

  const getAnimationDuration = () => {
    if (shouldInterfaceIntroAnimate()) return 700;
    return shouldAnimate() ? 800 : 0;
  };

  const getSlideDuration = () => {
    if (shouldInterfaceIntroAnimate()) return 500;
    return shouldAnimate() ? 600 : 0;
  };

  const isLoading = () => {
    return isFirstLaunch === null;
  };

  return {
    isFirstLaunch,
    hasAnimated,
    shouldAnimate,
    getAnimationDuration,
    getSlideDuration,
    markAnimationComplete,
    isLoading,
    shouldInterfaceIntroAnimate,
    markInterfaceIntroComplete,
  };
};
