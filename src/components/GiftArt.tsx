import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, stroke } from '@/theme';

/** Étoile à 5 branches centrée sur (cx, cy). */
function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/**
 * Décor des écrans de tirage : un paquet cadeau lime avec son nœud, une étoile et un rond ink.
 * À poser en absolu dans une carte colorée ; `size` est la taille du paquet.
 */
export function GiftArt({
  width,
  height,
  size = 44,
  centered,
  style,
}: {
  width: number;
  height: number;
  size?: number;
  /** Paquet au centre (carte « Appuie pour ouvrir ») plutôt qu'en bas à droite. */
  centered?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const box = size;
  const x = centered ? width / 2 - box / 2 : width - box * 2.8;
  const y = centered ? height * 0.24 : height - box * 1.18;
  const mid = x + box / 2;
  const bow = box * 0.38;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={[styles.art, style]} aria-hidden>
      <Circle cx={width - 40} cy={centered ? 24 : 22} r={centered ? 40 : 44} fill={colors.ink} />
      <Rect x={x} y={y} width={box} height={box * 0.9} rx={box * 0.12} fill={colors.lime} stroke={colors.ink} strokeWidth={stroke} />
      <Path d={`M${x} ${y + box * 0.32}h${box}M${mid} ${y}v${box * 0.9}`} stroke={colors.ink} strokeWidth={stroke} />
      <Path
        d={`M${mid} ${y}c${-bow * 0.4}-${bow * 0.8} ${-bow * 1.3}-${bow * 0.65} ${-bow}-${bow * 0.12} ${bow * 0.2} ${bow * 0.3} ${bow} ${bow * 0.12} ${bow} ${bow * 0.12}zM${mid} ${y}c${bow * 0.4}-${bow * 0.8} ${bow * 1.3}-${bow * 0.65} ${bow}-${bow * 0.12}-${bow * 0.2} ${bow * 0.3}-${bow} ${bow * 0.12}-${bow} ${bow * 0.12}z`}
        fill={colors.surface}
        stroke={colors.ink}
        strokeWidth={stroke}
      />
      <Path d={star(centered ? 60 : x - box * 0.9, centered ? 58 : 44, centered ? 22 : 20)} fill={colors.surface} stroke={colors.ink} strokeWidth={stroke} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', right: 0, top: 0 },
});
