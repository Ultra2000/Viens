import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, posterAccent, posterColors, radius, shadow, stroke, type PosterColor } from '@/theme';
import { HandNote } from './HandNote';
import { PosterArt, type PosterMotif } from './PosterArt';
import { T } from './T';

export interface EventPosterProps {
  title: string;
  color?: PosterColor;
  /** Hauteur en px (118 dans une carte, 190 sur l'invitation). */
  height?: number;
  /** Taille du titre (32 dans une carte, 44 sur l'invitation). */
  titleSize?: number;
  /** Le titre est le titre de la page (invitation). */
  isHeading?: boolean;
  badge?: string;
  badgeTone?: 'dark' | 'light';
  /** Note manuscrite en haut à gauche (« t'es invité·e ! »). */
  note?: string;
  /** Le dessin qui dit de quoi il s'agit (gâteau d'anniversaire, maison…) ; formes abstraites par défaut. */
  motif?: PosterMotif;
  /** Taille du dessin (par défaut, toute la hauteur) : plus petit pour laisser la place à un titre long. */
  artSize?: number;
  /** Ombre décalée shadow-pop. */
  pop?: boolean;
  /** Sans contour (quand l'affiche est le haut d'une EventCard). */
  bare?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Étoile à 5 branches centrée sur (cx, cy). */
function starPath(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/**
 * L'affiche d'une soirée : c'est elle qu'on partage.
 * 2–3 formes en haut à droite, titre en bas à gauche, texte toujours ink.
 */
export function EventPoster({
  title,
  color = 'pink',
  height = 118,
  titleSize = 32,
  isHeading,
  badge,
  badgeTone = 'dark',
  note,
  motif = 'shapes',
  artSize,
  pop,
  bare,
  style,
}: EventPosterProps) {
  const w = 190;
  const h = height;
  const big = h * 0.36;
  return (
    <View
      style={[
        styles.poster,
        { height, backgroundColor: posterColors[color] },
        bare ? styles.bare : null,
        pop ? { boxShadow: shadow.pop } : null,
        style,
      ]}
    >
      {motif !== 'shapes' ? (
        <PosterArt motif={motif} color={color} size={artSize ?? Math.min(h - 6, 150)} style={styles.art} />
      ) : (
      <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={styles.shapes} aria-hidden>
        <Circle cx={w - 30} cy={h * 0.16} r={big} fill={colors.ink} />
        <Circle
          cx={w - 80}
          cy={h * 0.8}
          r={h * 0.2}
          fill={posterAccent[color]}
          stroke={colors.ink}
          strokeWidth={stroke}
        />
        <Path d={starPath(w - 138, h * 0.38, h * 0.2)} fill={colors.surface} stroke={colors.ink} strokeWidth={stroke} />
      </Svg>
      )}

      {badge ? (
        <View style={[styles.badge, badgeTone === 'dark' ? styles.badgeDark : styles.badgeLight]}>
          <T variant="smallBold" color={badgeTone === 'dark' ? colors.surface : colors.ink}>
            {badge}
          </T>
        </View>
      ) : null}

      {note ? <HandNote rotate={-5} size={24} color={colors.ink} style={styles.note}>{note}</HandNote> : null}

      <T
        variant="posterTitle"
        accessibilityRole={isHeading ? 'header' : undefined}
        numberOfLines={2}
        style={[styles.title, { fontSize: titleSize, lineHeight: titleSize * 1.05, letterSpacing: titleSize > 36 ? -1.5 : -1 }]}
      >
        {title}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: {
    position: 'relative',
    overflow: 'hidden',
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.xl,
  },
  bare: {
    borderWidth: 0,
    borderBottomWidth: stroke,
    borderRadius: 0,
  },
  shapes: { position: 'absolute', right: 0, top: 0 },
  art: { position: 'absolute', right: 8, top: 3 },
  title: { position: 'absolute', left: 16, right: 16, bottom: 12 },
  badge: {
    position: 'absolute',
    left: 16,
    top: 12,
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeDark: { backgroundColor: colors.ink },
  badgeLight: { backgroundColor: colors.surface },
  note: { position: 'absolute', left: 18, top: 14 },
});
