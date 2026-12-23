import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { PosterCover } from '@/data/types';
import { colors, posterColors, radius, shadow, stroke, type PosterColor } from '@/theme';
import { PosterArt, type PosterMotif } from './PosterArt';
import { PosterPhoto, usePosterPhoto } from './PosterPhoto';
import { T } from './T';

export interface PastEventCardProps {
  title: string;
  color: PosterColor;
  /** Photo de fond de l'affiche. */
  photo?: PosterCover | null;
  /** Le dessin de l'affiche (selon le type de soirée). */
  motif?: PosterMotif;
  /** « Sam. 13 déc. · 14 venus » */
  details: string;
  /** « 86 photos · album à créer », « Album souvenir prêt »… */
  tag: string;
  /** L'étiquette appelle à agir (album à créer) : fond lime. */
  tagHighlight?: boolean;
  href: Href;
  pop?: boolean;
}

/** Une soirée passée, en carte compacte : un bout d'affiche à gauche, l'état des photos à droite. Sert aussi à la liste d'envies, sur l'accueil. */
export function PastEventCard({ title, color, photo, motif = 'shapes', details, tag, tagHighlight, href, pop }: PastEventCardProps) {
  const router = useRouter();
  const cover = usePosterPhoto(photo);
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="link"
      accessibilityLabel={`${title}, ${details}, ${tag}`}
      style={({ pressed }) => [styles.card, pop && { boxShadow: shadow.pop }, pressed && { opacity: 0.9 }]}
    >
      <View style={[styles.poster, { backgroundColor: posterColors[color] }]}>
        {cover.photo ? (
          <PosterPhoto photo={cover.photo} onError={cover.onError} />
        ) : (
          <PosterArt motif={motif} color={color} size={84} style={styles.art} />
        )}
      </View>
      <View style={styles.body}>
        <T variant="cardTitle" numberOfLines={1} style={styles.title}>
          {title}
        </T>
        <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
          {details}
        </T>
        <View style={[styles.tag, { backgroundColor: tagHighlight ? colors.lime : colors.ground }]}>
          <T variant="smallBold">{tag}</T>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    minHeight: 104,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    overflow: 'hidden',
  },
  poster: { width: 92, borderRightWidth: stroke, borderColor: colors.ink, overflow: 'hidden', justifyContent: 'center' },
  art: { alignSelf: 'center' },
  body: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, gap: 3 },
  title: { fontSize: 20, lineHeight: 24 },
  tag: {
    alignSelf: 'flex-start',
    marginTop: 4,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
});
