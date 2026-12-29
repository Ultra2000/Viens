import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { colors, stroke } from '@/theme';
import { NATIVE_DRIVER, prefersStill } from './motion';

const PIECES = 34;
const DURATION = 2200;
const STEPS = [0, 0.08, 0.16, 0.26, 0.38, 0.5, 0.62, 0.74, 0.87, 1];
const PALETTE = [colors.partyPink, colors.lime, colors.lilac, colors.tangerine, colors.surface];

/** Un nombre entre 0 et 1, toujours le même pour une pièce : la dispersion est réglée une fois pour toutes. */
function spread(i: number, salt: number) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Une volée de confettis par-dessus l'écran, quand on répond « Je viens ».
 * Une volée par montage ; rien si le téléphone demande moins d'animations.
 */
export function ConfettiBurst({ onEnd }: { onEnd: () => void }) {
  const { width, height } = useWindowDimensions();
  const [time] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let left = false;
    prefersStill().then((still) => {
      if (left) return;
      if (still) {
        onEnd();
        return;
      }
      setShown(true);
      Animated.timing(time, { toValue: 1, duration: DURATION, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }).start(({ finished }) => {
        if (finished) onEnd();
      });
    });
    return () => {
      left = true;
      time.stopAnimation();
    };
    // Une volée par montage : onEnd change à chaque rendu du parent, sans la relancer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [time]);

  if (!shown) return null;

  // Deux canons, en bas à gauche et à droite : ça monte, puis ça retombe.
  const reach = Math.min(width, 480);
  const pieces = Array.from({ length: PIECES }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const startX = width / 2 + side * (reach / 2 - 10);
    const speedX = -side * (0.15 + spread(i, 1) * 0.85) * reach;
    const up = (0.75 + spread(i, 2) * 0.75) * height;
    const x = STEPS.map((t) => startX + speedX * (1 - (1 - t) ** 2));
    // Chacun a son élan et son poids : ils ne retombent pas tous ensemble.
    const push = 1.6 + spread(i, 5) * 0.8;
    const weight = 2 + spread(i, 6) * 1.1;
    const y = STEPS.map((t) => height * 0.8 - up * push * t + up * weight * t * t);
    const size = 9 + spread(i, 3) * 7;
    const turns = (spread(i, 4) - 0.5) * 1440;
    return (
      <Animated.View
        key={i}
        style={[
          styles.piece,
          {
            width: size,
            height: i % 3 ? size : size * 0.6,
            borderRadius: i % 3 === 1 ? size : 2,
            backgroundColor: PALETTE[i % PALETTE.length],
            opacity: time.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: time.interpolate({ inputRange: STEPS, outputRange: x }) },
              { translateY: time.interpolate({ inputRange: STEPS, outputRange: y }) },
              { rotate: time.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${Math.round(turns)}deg`] }) },
            ],
          },
        ]}
      />
    );
  });

  return (
    <View style={styles.layer} aria-hidden importantForAccessibility="no-hide-descendants">
      {pieces}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  piece: { position: 'absolute', left: 0, top: 0, borderWidth: stroke, borderColor: colors.ink },
});
