import { StyleSheet, View } from 'react-native';
import { colors, stroke } from '@/theme';
import { T } from './T';

export interface StatCardProps {
  value: string | number;
  label: string;
  /** Fond lime (le compteur des oui). */
  highlight?: boolean;
}

export function StatCard({ value, label, highlight }: StatCardProps) {
  return (
    <View
      style={[styles.card, highlight && { backgroundColor: colors.lime }]}
      accessible
      accessibilityLabel={`${value} ${label}`}
    >
      <T variant="stat">{String(value)}</T>
      <T variant="small" style={{ marginTop: 4 }}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
