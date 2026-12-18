import { View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors, fonts } from '@/theme';
import { T } from './T';

/**
 * Le symbole Kichill, d'après la maquette « Logo Kichill » : la bulle lime avec son K et l'étoile.
 * Même dessin que l'icône de l'app.
 */
export function KichillSymbol({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={(size * 760) / 800} viewBox="150 150 800 760">
      <G transform="translate(30 30)" fill={colors.ink}>
        <Rect x={182} y={214} width={640} height={500} rx={170} />
        <Path d="M300 640 L236 858 L480 680 Z" />
      </G>
      <Path d="M300 640 L236 858 L480 680 Z" fill={colors.lime} stroke={colors.ink} strokeWidth={30} strokeLinejoin="round" />
      <Rect x={182} y={214} width={640} height={500} rx={170} fill={colors.lime} stroke={colors.ink} strokeWidth={30} />
      <Path d="M305 690 L445 690 L372 745 L290 745 Z" fill={colors.lime} />
      <SvgText x={502} y={612} textAnchor="middle" fontFamily={fonts.display} fontSize={380} fontWeight="800" fill={colors.ink} letterSpacing={-10}>
        K
      </SvgText>
      <Path
        d="M808 168 l34 70 l77 11 l-56 54 l13 77 l-68 -36 l-69 36 l13 -77 l-56 -54 l77 -11 z"
        fill={colors.surface}
        stroke={colors.ink}
        strokeWidth={24}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Le logo complet : le symbole et le nom, comme dans la maquette (symbole un peu plus haut que les lettres).
 * `size` est la taille du nom ; lu « Kichill » par les lecteurs d'écran.
 */
export function KichillLogo({ size = 28, color = colors.ink }: { size?: number; color?: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Kichill" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.14 }}>
      <KichillSymbol size={size * 1.2} />
      <T
        variant="screenTitle"
        color={color}
        importantForAccessibility="no"
        style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.1, letterSpacing: -size * 0.038 }}
      >
        Kichill
      </T>
    </View>
  );
}
