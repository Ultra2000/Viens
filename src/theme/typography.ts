import type { TextStyle } from 'react-native';
import { colors, fonts } from './tokens';

/** Styles de texte du design system (tokens.json › type.groups). */
export const typography = {
  posterTitle: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46, letterSpacing: -1.5 },
  screenTitle: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: -0.8 },
  cardTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, letterSpacing: -0.5 },
  stat: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30 },
  section: { fontFamily: fonts.sansExtraBold, fontSize: 16, lineHeight: 20 },
  bodyStrong: { fontFamily: fonts.sansBold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.sansBold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: fonts.sansSemiBold, fontSize: 12, lineHeight: 16 },
  smallBold: { fontFamily: fonts.sansBold, fontSize: 12, lineHeight: 16 },
  hand: { fontFamily: fonts.hand, fontSize: 22, lineHeight: 26, color: colors.violet },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
