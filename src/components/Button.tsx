import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { colors, fonts, radius, shadow, stroke } from '@/theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';

export interface ButtonProps {
  /** primary = action principale en bas d'écran (une par écran). */
  variant?: 'primary' | 'secondary' | 'ghost';
  block?: boolean;
  icon?: IconName;
  href?: Href;
  onPress?: () => void;
  disabled?: boolean;
  /** Couleur de l'ombre du bouton principal (défaut party-pink). */
  shadowColor?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children: string;
}

export function Button({
  variant = 'primary',
  block,
  icon,
  href,
  onPress,
  disabled,
  shadowColor,
  accessibilityLabel,
  style,
  children,
}: ButtonProps) {
  const router = useRouter();
  const fg = variant === 'primary' ? colors.surface : variant === 'ghost' ? colors.violet : colors.ink;
  const variantStyle =
    variant === 'primary'
      ? [styles.primary, { boxShadow: shadowColor ? `4px 4px 0px ${shadowColor}` : shadow.cta }]
      : variant === 'secondary'
        ? styles.secondary
        : styles.ghost;

  return (
    <Pressable
      onPress={href ? () => router.push(href) : onPress}
      disabled={disabled}
      accessibilityRole={href ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.base,
        variantStyle,
        block && styles.block,
        disabled && styles.disabled,
        style,
        pressed && (variant === 'primary' ? [styles.sunk, { boxShadow: `1px 1px 0px ${shadowColor ?? colors.partyPink}` }] : styles.pressed),
      ]}
    >
      {icon ? <Icon name={icon} color={fg} size={variant === 'primary' ? 22 : 18} strokeWidth={2.2} /> : null}
      <T
        style={{
          color: fg,
          fontFamily: fonts.sansBold,
          fontSize: variant === 'primary' ? 16 : 14,
          lineHeight: 20,
        }}
      >
        {children}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: stroke,
    borderColor: colors.ink,
  },
  primary: {
    height: 52,
    paddingHorizontal: 22,
    borderRadius: radius.lg,
    backgroundColor: colors.ink,
  },
  secondary: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  ghost: {
    height: 44,
    paddingHorizontal: 8,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  block: { alignSelf: 'stretch' },
  disabled: { opacity: 0.45, boxShadow: 'none' },
  pressed: { opacity: 0.85, transform: [{ translateX: 1 }, { translateY: 1 }] },
  /** Le bouton s'enfonce dans son ombre. */
  sunk: { transform: [{ translateX: 3 }, { translateY: 3 }] },
});
