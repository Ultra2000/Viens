import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, stroke } from '@/theme';
import { Icon } from './Icon';
import { T } from './T';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  /** Nom accessible (« Boissons à ramener »). */
  label: string;
  disabled?: boolean;
  /** Fond lime quand la valeur est au-dessus du minimum. */
  highlight?: boolean;
}

/** Choix d'une quantité : − 2 +. Réglable au lecteur d'écran par balayage haut/bas. */
export function Stepper({ value, onChange, min = 0, max, label, disabled, highlight }: StepperProps) {
  const canLess = !disabled && value > min;
  const canMore = !disabled && value < max;
  const on = highlight && value > min;

  return (
    <View
      style={[styles.row, on && { backgroundColor: colors.lime }, disabled && { opacity: 0.5 }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment' && canMore) onChange(value + 1);
        if (e.nativeEvent.actionName === 'decrement' && canLess) onChange(value - 1);
      }}
    >
      <Pressable
        onPress={() => canLess && onChange(value - 1)}
        disabled={!canLess}
        hitSlop={6}
        style={({ pressed }) => [styles.button, !canLess && { opacity: 0.3 }, pressed && { opacity: 0.6 }]}
        importantForAccessibility="no"
      >
        <Icon name="minus" size={16} strokeWidth={2.4} />
      </Pressable>
      <T variant="label" style={styles.value}>
        {String(value)}
      </T>
      <Pressable
        onPress={() => canMore && onChange(value + 1)}
        disabled={!canMore}
        hitSlop={6}
        style={({ pressed }) => [styles.button, !canMore && { opacity: 0.3 }, pressed && { opacity: 0.6 }]}
        importantForAccessibility="no"
      >
        <Icon name="plus" size={16} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    flexShrink: 0,
  },
  button: { width: 34, height: '100%', alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 20, textAlign: 'center' },
});
