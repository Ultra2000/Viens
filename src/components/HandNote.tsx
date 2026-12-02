import type { StyleProp, TextStyle } from 'react-native';
import { colors } from '@/theme';
import { T } from './T';

export interface HandNoteProps {
  /** Rotation en degrés (−6 à 6). */
  rotate?: number;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: string;
}

/**
 * Note manuscrite (Caveat). Une ou deux par écran,
 * jamais pour une info ou une action.
 */
export function HandNote({ rotate = -4, size = 22, color = colors.violet, style, children }: HandNoteProps) {
  return (
    <T
      variant="hand"
      color={color}
      style={[{ fontSize: size, lineHeight: size * 1.15, transform: [{ rotate: `${rotate}deg` }] }, style]}
    >
      {children}
    </T>
  );
}
