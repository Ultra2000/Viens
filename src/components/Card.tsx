import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, stroke } from '@/theme';

/** Bloc blanc cerné d'ink, pour les listes et réglages. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Une ligne de Card, séparée de la suivante par un trait line. */
export function CardRow({ children, last, style }: { children: ReactNode; last?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, !last && styles.divider, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  divider: { borderBottomWidth: stroke, borderBottomColor: colors.line },
});
