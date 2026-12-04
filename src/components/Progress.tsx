import { StyleSheet, View } from 'react-native';
import { colors, stroke } from '@/theme';

/** Barre de remplissage (réservé / demandé). Décorative : le texte à côté dit la même chose. */
export function Progress({ value, max, small, color = colors.ink }: { value: number; max: number; small?: boolean; color?: string }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <View
      style={[styles.track, small && { height: 8 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }, pct >= 100 && { backgroundColor: colors.lime }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 10,
    borderRadius: 5,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.ink },
});
