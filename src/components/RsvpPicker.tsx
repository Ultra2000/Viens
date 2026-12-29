import { Pressable, StyleSheet, View } from 'react-native';
import { colors, fonts, shadow, stroke } from '@/theme';
import type { Rsvp } from '@/data/types';
import { Icon } from './Icon';
import { T } from './T';

export interface RsvpPickerProps {
  value: Rsvp | null;
  onChange: (v: Rsvp) => void;
  label?: string;
  /** Tant que rien n'est choisi, « Je viens » est déjà en couleur : c'est la réponse qu'on espère. */
  inviting?: boolean;
}

const options: { id: Rsvp; label: string; on: string }[] = [
  { id: 'yes', label: 'Je viens', on: colors.lime },
  { id: 'maybe', label: 'Peut-être', on: colors.lime },
  { id: 'no', label: 'Non', on: colors.lilac },
];

/**
 * Les trois réponses. L'état choisi se voit à la coche,
 * à l'ombre et à la graisse, pas seulement à la couleur.
 */
export function RsvpPicker({ value, onChange, label = 'Ta réponse', inviting }: RsvpPickerProps) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.id)}
            style={({ pressed }) => [
              styles.opt,
              inviting && !value && o.id === 'yes' && { backgroundColor: o.on },
              on && { backgroundColor: o.on, boxShadow: shadow.popSm },
              pressed && styles.sunk,
            ]}
          >
            {on ? <Icon name="check" size={15} strokeWidth={3} /> : null}
            <T style={{ fontFamily: on ? fonts.sansExtraBold : fonts.sansBold, fontSize: 15, lineHeight: 20 }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  opt: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    height: 52,
    borderRadius: 16,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunk: { transform: [{ translateX: 2 }, { translateY: 2 }], boxShadow: 'none' },
});
