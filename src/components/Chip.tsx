import { Pressable, StyleSheet, View } from 'react-native';
import { colors, fonts, radius, stroke } from '@/theme';
import { T } from './T';

export interface ChipProps {
  /** default = choix possible · selected = choisi · taken = pris · free = encore libre */
  variant?: 'default' | 'selected' | 'taken' | 'free';
  onPress?: () => void;
  /** Pour un groupe de chips à choix unique. */
  role?: 'button' | 'radio' | 'tab';
  children: string;
}

export function Chip({ variant = 'default', onPress, role = 'button', children }: ChipProps) {
  const selected = variant === 'selected';
  const textColor = selected ? colors.surface : variant === 'free' ? colors.inkMuted : colors.ink;
  const font = variant === 'default' || variant === 'free' ? fonts.sansSemiBold : fonts.sansBold;
  const label = <T style={{ color: textColor, fontFamily: font, fontSize: 13, lineHeight: 18 }}>{children}</T>;

  if (!onPress || variant === 'free') {
    return <View style={[styles.chip, styles[variant]]}>{label}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={role === 'button' ? undefined : role === 'tab' ? { selected } : { checked: selected }}
      style={({ pressed }) => [styles.chip, styles[variant], pressed && { opacity: 0.8 }]}
    >
      {label}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  default: {},
  selected: { backgroundColor: colors.ink },
  taken: { backgroundColor: colors.lime },
  free: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: colors.dashed },
});
