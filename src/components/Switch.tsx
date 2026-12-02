import { Pressable, StyleSheet, View } from 'react-native';
import { colors, stroke } from '@/theme';

export interface SwitchProps {
  /** Nom accessible (« Activer la cagnotte »). */
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  /** Couleur du bouton quand c'est activé (défaut party-pink). */
  knobColor?: string;
}

export function Switch({ label, value, onValueChange, knobColor = colors.partyPink }: SwitchProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      hitSlop={6}
      style={[styles.track, value && styles.trackOn]}
    >
      <View style={[styles.knob, value && { backgroundColor: knobColor, borderColor: knobColor }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 52,
    height: 32,
    borderRadius: 16,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.line,
    padding: 3,
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  trackOn: { backgroundColor: colors.ink, justifyContent: 'flex-end' },
  knob: {
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
  },
});
