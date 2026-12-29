import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { EventPoster, partyMotif } from '@/components';
import { NATIVE_DRIVER, prefersStill } from '@/components/motion';
import { EXAMPLES } from '@/data/partyKinds';
import { colors, maxContentWidth } from '@/theme';

/** Temps laissé à chaque affiche. */
const EACH_MS = 3200;

/** En dessous de cette hauteur, le dessin passe à côté du titre. */
const STACK_FROM = 190;

type Example = (typeof EXAMPLES)[number];

/**
 * Un paquet d'affiches d'exemple : celle du dessus s'envole, la suivante prend sa place.
 * Prend toute la hauteur libre. Immobile si le téléphone demande moins d'animations.
 */
export function PosterDeck({ onPick }: { onPick: (example: Example) => void }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  /** Numéro de l'affiche du dessus, qui ne fait qu'augmenter. */
  const [top, setTop] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let left = false;
      let timer: ReturnType<typeof setInterval> | undefined;
      prefersStill().then((still) => {
        if (!still && !left) timer = setInterval(() => setTop((n) => n + 1), EACH_MS);
      });
      return () => {
        left = true;
        clearInterval(timer);
      };
    }, []),
  );

  // Celle qui s'en va, celle du dessus, et celle qui attend dessous.
  const cards = [top - 1, top, top + 1].filter((n) => n >= 0);

  return (
    <View
      style={styles.deck}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      // Décor : « Organiser une soirée », juste en dessous, fait la même chose.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {size.height
        ? cards.map((n) => (
            <DeckCard
              key={n}
              example={EXAMPLES[n % EXAMPLES.length]}
              place={n - top}
              width={size.width}
              // L'ombre et l'affiche penchée dessous débordent un peu.
              height={size.height - 22}
              onPress={onPick}
            />
          ))
        : null}
    </View>
  );
}

/** place : 1 dessous, 0 au-dessus, -1 envolée. */
function DeckCard({ example, place, width, height, onPress }: { example: Example; place: number; width: number; height: number; onPress: (example: Example) => void }) {
  const [at] = useState(() => new Animated.Value(place));

  useEffect(() => {
    const move =
      place < 0
        ? Animated.timing(at, { toValue: place, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE_DRIVER })
        : // Sans dépassement : sous 0, la carte partirait vers la sortie.
          Animated.spring(at, { toValue: place, friction: 6, tension: 60, overshootClamping: true, useNativeDriver: NATIVE_DRIVER });
    move.start();
    return () => move.stop();
  }, [at, place]);

  // Assez loin pour sortir aussi d'un écran plus large que le contenu.
  const away = -(Math.max(width, maxContentWidth) + 80);
  return (
    <Animated.View
      style={[
        styles.card,
        {
          zIndex: 1 - place,
          transform: [
            { translateX: at.interpolate({ inputRange: [-1, 0, 1], outputRange: [away, 0, 0] }) },
            { translateY: at.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 0, 9] }) },
            { rotate: at.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-16deg', '0deg', '4deg'] }) },
            { scale: at.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, 1, 0.97] }) },
          ],
        },
      ]}
    >
      <Pressable onPress={() => onPress(example)} disabled={place !== 0}>
        <EventPoster
          title={example.title}
          color={example.color}
          motif={partyMotif(example.kind)}
          layout={height >= STACK_FROM ? 'stack' : 'side'}
          height={height}
          titleSize={height >= 260 ? 40 : 32}
          note={example.when.toLowerCase()}
          style={{ boxShadow: `5px 5px 0px ${colors.ink}` }}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  deck: { flex: 1, minHeight: 120, maxHeight: 480 },
  card: { position: 'absolute', left: 0, right: 0, top: 4 },
});
