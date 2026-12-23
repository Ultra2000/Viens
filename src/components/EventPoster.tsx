import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { PosterCover } from '@/data/types';
import { colors, maxContentWidth, posterAccent, posterColors, radius, shadow, stroke, type PosterColor } from '@/theme';
import { HandNote } from './HandNote';
import { PosterArt, type PosterMotif } from './PosterArt';
import { fitTitle, TITLE_LINE } from './posterTitle';
import { PosterPhoto, usePosterPhoto } from './PosterPhoto';
import { T } from './T';

export interface EventPosterProps {
  title: string;
  color?: PosterColor;
  /** Photo de fond, facultative : le titre passe alors sur une étiquette de la couleur de l'affiche. */
  photo?: PosterCover | null;
  /** side : dessin à droite du titre (cartes). stack : grand dessin au-dessus du titre (page d'un lien). */
  layout?: 'side' | 'stack';
  /** Hauteur en px (118 dans une carte, 240 sur l'invitation). */
  height?: number;
  /** Taille du titre, au plus : il rétrécit pour ne jamais toucher le dessin. */
  titleSize?: number;
  /** Le titre est le titre de la page (invitation). */
  isHeading?: boolean;
  badge?: string;
  badgeTone?: 'dark' | 'light';
  /** Note manuscrite en haut à gauche (« t'es invité·e ! »). */
  note?: string;
  /** Le dessin qui dit de quoi il s'agit (gâteau d'anniversaire, maison…) ; formes abstraites par défaut. */
  motif?: PosterMotif;
  /** Ombre décalée shadow-pop. */
  pop?: boolean;
  /** Sans contour (quand l'affiche est le haut d'une EventCard). */
  bare?: boolean;
  style?: StyleProp<ViewStyle>;
}

const LABEL_PADDING = 12;

/**
 * L'affiche d'une soirée : c'est elle qu'on partage.
 * Le titre est en bas à gauche, toujours ink, et ne passe jamais sur le dessin.
 */
export function EventPoster({
  title,
  color = 'pink',
  photo,
  layout = 'side',
  height: baseHeight = 118,
  titleSize: baseTitle = 32,
  isHeading,
  badge,
  badgeTone: tone = 'dark',
  note,
  motif = 'shapes',
  pop,
  bare,
  style,
}: EventPosterProps) {
  const window = useWindowDimensions();
  // En attendant la vraie largeur : celle d'une affiche dans les marges de l'écran.
  const [width, setWidth] = useState(Math.min(window.width || maxContentWidth, maxContentWidth) - 40);
  const stack = layout === 'stack';
  const cover = usePosterPhoto(photo);
  // Sur une photo, le titre reste plus discret : c'est elle qu'on veut voir.
  const height = cover.photo && stack ? baseHeight + 30 : baseHeight;
  const titleSize = cover.photo ? Math.min(baseTitle, 32) : baseTitle;
  const badgeTone = cover.photo ? 'light' : tone;
  const top = badge || note ? 44 : 10;

  // side : le titre a la place à gauche du dessin. stack : toute la largeur, sur deux lignes au plus.
  const sideArt = Math.min(height - 6, 120, width * 0.36);
  const twoLines = titleSize * TITLE_LINE * 2;
  const room = cover.photo
    ? { w: width - 24 - LABEL_PADDING * 2 - stroke * 2, h: Math.min(twoLines, height - top - 32) }
    : stack
      ? { w: width - 32, h: twoLines }
      : { w: width - 16 - sideArt - 14, h: height - top - 12 };
  const { size, lines } = fitTitle(title, titleSize, room.w, room.h);
  const zone = height - lines * size * TITLE_LINE - 20;
  // La note manuscrite est en haut à gauche : le dessin se pousse à droite, ou passe dessous si elle est longue.
  const noteEnd = note ? 24 + note.length * 8 : 0;
  const beside = Math.min(zone - 8, 170);
  const below = noteEnd > width - beside - 12;
  const stackArt = below ? Math.min(zone - 42, 170) : beside;
  const artLeft = below ? (width - stackArt) / 2 : Math.max((width - stackArt) / 2, noteEnd);

  return (
    <View
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={[
        styles.poster,
        { height, backgroundColor: posterColors[color] },
        bare ? styles.bare : null,
        pop ? { boxShadow: shadow.pop } : null,
        style,
      ]}
    >
      {cover.photo ? (
        <PosterPhoto photo={cover.photo} onError={cover.onError} />
      ) : stack && motif !== 'shapes' ? (
        <>
          <Confetti color={color} height={zone} width={width} bothSides={artLeft + stackArt < width - 56} />
          <PosterArt motif={motif} color={color} size={stackArt} style={{ position: 'absolute', top: below ? 42 : 8, left: artLeft }} />
        </>
      ) : (
        <PosterArt motif={motif} color={color} size={stack ? zone : sideArt} style={motif === 'shapes' ? styles.shapes : styles.art} />
      )}

      {badge ? (
        <View style={[styles.badge, badgeTone === 'dark' ? styles.badgeDark : styles.badgeLight]}>
          <T variant="smallBold" color={badgeTone === 'dark' ? colors.surface : colors.ink}>
            {badge}
          </T>
        </View>
      ) : null}

      {note && cover.photo ? (
        <View style={styles.noteLabel}>
          <HandNote rotate={0} size={22} color={colors.ink}>{note}</HandNote>
        </View>
      ) : note ? (
        <HandNote rotate={-5} size={24} color={colors.ink} style={styles.note}>{note}</HandNote>
      ) : null}

      <View style={cover.photo ? [styles.titleLabel, { backgroundColor: posterColors[color] }] : styles.title}>
        <T
          variant="posterTitle"
          accessibilityRole={isHeading ? 'header' : undefined}
          numberOfLines={lines}
          style={[
            { maxWidth: room.w, fontSize: size, lineHeight: size * TITLE_LINE, letterSpacing: size > 36 ? -1.5 : size > 24 ? -1 : -0.5 },
          ]}
        >
          {title}
        </T>
      </View>
    </View>
  );
}

/** Des formes de fête de chaque côté du dessin, dans les couleurs de la palette. */
function Confetti({ color, width, height, bothSides }: { color: PosterColor; width: number; height: number; bothSides: boolean }) {
  const line = { stroke: colors.ink, strokeWidth: stroke };
  const [a, b, c] = [posterAccent[color], colors.surface, color === 'tangerine' ? colors.lime : colors.tangerine];
  const right = width - 30;
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
      <Circle cx={30} cy={height * 0.5} r={7} fill={a} {...line} />
      <Rect x={52} y={height * 0.74} width={11} height={11} fill={c} {...line} transform={`rotate(20 57 ${height * 0.74 + 5})`} />
      <Path d={`M22 ${height * 0.86} q8 -10 16 0`} fill="none" {...line} strokeLinecap="round" />
      {bothSides ? (
        <>
          <Circle cx={right} cy={height * 0.2} r={9} fill={b} {...line} />
          <Rect x={right - 26} y={height * 0.76} width={12} height={12} fill={a} {...line} transform={`rotate(-15 ${right - 20} ${height * 0.76 + 6})`} />
          <Path d={`M${right - 8} ${height * 0.52} q9 -10 18 0`} fill="none" {...line} strokeLinecap="round" />
        </>
      ) : null}
    </Svg>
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
  title: { position: 'absolute', left: 16, bottom: 12 },
  titleLabel: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: LABEL_PADDING,
    paddingVertical: 6,
  },
  noteLabel: {
    position: 'absolute',
    left: 14,
    top: 12,
    maxWidth: '85%',
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 1,
    transform: [{ rotate: '-3deg' }],
  },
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
