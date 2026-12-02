import { Text, type TextProps } from 'react-native';
import { colors, typography, type TypographyVariant } from '@/theme';

export interface TProps extends TextProps {
  variant?: TypographyVariant;
  color?: string;
}

/** Texte du design system : une variante = un style de tokens.json. */
export function T({ variant = 'body', color, style, ...rest }: TProps) {
  return <Text {...rest} style={[{ color: colors.ink }, typography[variant], color ? { color } : null, style]} />;
}
