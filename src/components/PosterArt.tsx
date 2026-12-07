import type { ReactNode } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { colors, posterAccent, posterColors, stroke, type PosterColor } from '@/theme';

/**
 * Le dessin d'une affiche : il dit de quoi il s'agit avant même de lire le titre.
 * shapes : les formes abstraites d'origine (accueil, soirée « autre »).
 */
export type PosterMotif =
  | 'shapes'
  | 'anniv'
  | 'cremaillere'
  | 'afterwork'
  | 'love'
  | 'bde'
  | 'noel'
  | 'naissance'
  | 'gift';

/** Type de soirée → dessin. */
export function partyMotif(kind: string | null | undefined): PosterMotif {
  switch (kind) {
    case 'anniv':
      return 'anniv';
    case 'cremaillere':
      return 'cremaillere';
    case 'afterwork':
      return 'afterwork';
    case 'evjf':
      return 'love';
    case 'bde':
      return 'bde';
    default:
      return 'shapes';
  }
}

/** Thème d'un tirage de cadeaux → dessin. */
export function giftMotif(theme: string | null | undefined): PosterMotif {
  switch (theme) {
    case 'noel':
      return 'noel';
    case 'coloc':
      return 'cremaillere';
    default:
      return 'gift';
  }
}

/** Occasion d'un cadeau commun sans soirée → dessin (un départ, c'est un pot : on trinque). */
export function potMotif(occasion: string | null | undefined): PosterMotif {
  switch (occasion) {
    case 'anniversaire':
      return 'anniv';
    case 'depart':
      return 'afterwork';
    case 'naissance':
      return 'naissance';
    case 'mariage':
      return 'love';
    default:
      return 'gift';
  }
}

/** Occasion d'une liste d'envies → dessin. */
export function wishlistMotif(occasion: string | null | undefined): PosterMotif {
  switch (occasion) {
    case 'anniversaire':
      return 'anniv';
    case 'noel':
      return 'noel';
    case 'naissance':
      return 'naissance';
    case 'mariage':
      return 'love';
    default:
      return 'gift';
  }
}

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

/** Une troisième couleur de la palette, différente du fond et de l'accent. */
function thirdColor(color: PosterColor) {
  const taken = [posterColors[color], posterAccent[color]];
  return [colors.tangerine, colors.lime, colors.lilac, colors.partyPink].find((c) => !taken.includes(c)) ?? colors.surface;
}

const line = { stroke: colors.ink, strokeWidth: stroke, strokeLinejoin: 'round' as const };

/** Les dessins, dans une boîte de 120 × 120. */
function drawing(motif: PosterMotif, color: PosterColor): ReactNode {
  const bg = posterColors[color];
  const accent = posterAccent[color];
  const third = thirdColor(color);
  switch (motif) {
    case 'anniv':
      return (
        <G>
          <Rect x={12} y={26} width={8} height={8} fill={third} {...line} transform="rotate(20 16 30)" />
          <Circle cx={104} cy={40} r={4} fill={colors.ink} />
          <Rect x={98} y={12} width={7} height={7} fill={colors.surface} {...line} transform="rotate(-15 101 15)" />
          <Circle cx={18} cy={60} r={3} fill={colors.surface} {...line} />
          <Rect x={20} y={70} width={80} height={34} rx={7} fill={colors.surface} {...line} />
          <Path d="M20 82 q10 9 20 0 q10 9 20 0 q10 9 20 0 q10 9 20 0" fill="none" {...line} />
          <Rect x={30} y={46} width={60} height={26} rx={7} fill={accent} {...line} />
          {[44, 57, 70].map((x) => (
            <G key={x}>
              <Rect x={x} y={28} width={6} height={18} rx={1.5} fill={colors.surface} {...line} />
              <Path d={`M${x + 3} 26 q-4 -6 0 -12 q4 6 0 12 z`} fill={third} {...line} />
            </G>
          ))}
        </G>
      );
    case 'cremaillere':
      return (
        <G>
          <Path d="M30 62 L64 34 L98 62 L98 102 L30 102 Z" fill={colors.surface} {...line} />
          <Path d="M22 66 L64 30 L106 66" fill="none" stroke={colors.ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
          <Rect x={56} y={76} width={16} height={26} fill={accent} {...line} />
          <Circle cx={68} cy={90} r={1.6} fill={colors.ink} />
          <Rect x={38} y={70} width={12} height={11} fill={third} {...line} />
          <Rect x={78} y={70} width={12} height={11} fill={third} {...line} />
          <Circle cx={20} cy={22} r={9} fill={third} {...line} />
          <Circle cx={20} cy={22} r={3} fill={bg} {...line} />
          <Path d="M28 27 L46 37 M38 32 l3 -5 M43 35 l3 -5" fill="none" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
        </G>
      );
    case 'afterwork':
      return (
        <G>
          <G transform="rotate(-14 44 66)">
            <Path d="M30 36 L58 36 L54 100 L34 100 Z" fill={accent} {...line} />
            <Path d="M31 50 L57 50" {...line} />
            <Ellipse cx={44} cy={36} rx={15} ry={6} fill={colors.surface} {...line} />
          </G>
          <G transform="rotate(14 80 66)">
            <Path d="M66 36 L94 36 L90 100 L70 100 Z" fill={third} {...line} />
            <Path d="M67 50 L93 50" {...line} />
            <Ellipse cx={80} cy={36} rx={15} ry={6} fill={colors.surface} {...line} />
          </G>
          <Path d="M62 8 L62 18 M50 12 L55 20 M74 12 L69 20" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" />
        </G>
      );
    case 'love':
      return (
        <G>
          <Circle cx={44} cy={70} r={24} fill="none" stroke={colors.ink} strokeWidth={10} />
          <Circle cx={44} cy={70} r={24} fill="none" stroke={third} strokeWidth={5} />
          <Circle cx={76} cy={70} r={24} fill="none" stroke={colors.ink} strokeWidth={10} />
          <Circle cx={76} cy={70} r={24} fill="none" stroke={accent === bg ? colors.surface : accent} strokeWidth={5} />
          <Path d="M84 22 c0 -8 11 -8 11 0 c0 -8 11 -8 11 0 c0 8 -11 13 -11 16 c0 -3 -11 -8 -11 -16 z" fill={colors.partyPink === bg ? colors.surface : colors.partyPink} {...line} />
          <Path d={star(22, 26, 9)} fill={colors.surface} {...line} />
        </G>
      );
    case 'bde':
      return (
        <G>
          <Circle cx={56} cy={68} r={40} fill={colors.ink} />
          <Circle cx={56} cy={68} r={31} fill="none" stroke={colors.surface} strokeWidth={0.8} />
          <Circle cx={56} cy={68} r={23} fill="none" stroke={colors.surface} strokeWidth={0.8} />
          <Circle cx={56} cy={68} r={13} fill={accent} {...line} />
          <Circle cx={56} cy={68} r={2.5} fill={colors.surface} />
          <Path d="M100 10 L100 34" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
          <Path d="M100 10 q12 4 10 16" fill="none" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
          <Ellipse cx={95} cy={36} rx={7} ry={5} fill={third} {...line} />
          <Path d={star(108, 62, 8)} fill={colors.surface} {...line} />
        </G>
      );
    case 'noel': {
      const tree = bg === colors.lime ? colors.surface : colors.lime;
      return (
        <G>
          <Path d="M60 16 L92 58 L77 58 L100 94 L20 94 L43 58 L28 58 Z" fill={tree} {...line} />
          <Rect x={53} y={94} width={14} height={12} fill={colors.ink} />
          <Path d={star(60, 14, 11)} fill={third === tree ? colors.tangerine : third} {...line} />
          <Circle cx={46} cy={80} r={4.5} fill={colors.partyPink === bg ? colors.surface : colors.partyPink} {...line} />
          <Circle cx={74} cy={74} r={4.5} fill={colors.surface} {...line} />
          <Circle cx={62} cy={48} r={4} fill={accent === tree ? colors.surface : accent} {...line} />
          <Circle cx={10} cy={30} r={2.5} fill={colors.surface} {...line} />
          <Circle cx={110} cy={40} r={2.5} fill={colors.surface} {...line} />
        </G>
      );
    }
    case 'naissance':
      return (
        <G>
          <Path d="M66 26 A38 38 0 1 0 100 84 A30 30 0 1 1 66 26 Z" fill={colors.surface} {...line} />
          <Path d={star(98, 24, 11)} fill={accent} {...line} />
          <Path d={star(28, 22, 7)} fill={third} {...line} />
          <Circle cx={108} cy={56} r={3} fill={colors.surface} {...line} />
          <Circle cx={16} cy={52} r={2.5} fill={colors.ink} />
        </G>
      );
    case 'gift':
      return (
        <G>
          <Rect x={26} y={56} width={68} height={46} fill={accent} {...line} />
          <Rect x={20} y={42} width={80} height={16} fill={colors.surface} {...line} />
          <Rect x={54} y={42} width={12} height={60} fill={third} {...line} />
          <Path d="M60 42 C42 22 30 38 60 42 Z" fill={third} {...line} />
          <Path d="M60 42 C78 22 90 38 60 42 Z" fill={third} {...line} />
          <Path d={star(104, 18, 9)} fill={colors.surface} {...line} />
          <Circle cx={16} cy={24} r={3} fill={colors.ink} />
        </G>
      );
    default:
      return (
        <G>
          <Circle cx={96} cy={22} r={40} fill={colors.ink} />
          <Circle cx={54} cy={94} r={22} fill={accent} {...line} />
          <Path d={star(28, 48, 20)} fill={colors.surface} {...line} />
        </G>
      );
  }
}

/**
 * Le dessin posé en haut à droite d'une affiche colorée (position absolue).
 * size : côté du carré de dessin, en pixels.
 */
export function PosterArt({
  motif,
  color,
  size,
  style,
}: {
  motif: PosterMotif;
  color: PosterColor;
  size: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" style={style} aria-hidden>
      {drawing(motif, color)}
    </Svg>
  );
}
