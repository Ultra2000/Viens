import { useEffect, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';
import { NATIVE_DRIVER, prefersStill } from './motion';

/** Arrive en rebondissant, une fois, à l'ouverture de l'écran (l'affiche d'une invitation). Toujours visible. */
export function PopIn({ children }: { children: ReactNode }) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let left = false;
    prefersStill().then((still) => {
      if (left) return;
      if (still) progress.setValue(1);
      else Animated.spring(progress, { toValue: 1, friction: 5, tension: 70, useNativeDriver: NATIVE_DRIVER }).start();
    });
    return () => {
      left = true;
      progress.stopAnimation();
    };
  }, [progress]);

  return (
    <Animated.View
      style={{
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
          { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['-2deg', '0deg'] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}
