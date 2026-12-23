import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { PosterCover } from '@/data/types';
import { colors, radius, shadow, stroke, type PosterColor } from '@/theme';
import { AvatarStack, type Person } from './AvatarStack';
import { EventPoster } from './EventPoster';
import { HandNote } from './HandNote';
import type { PosterMotif } from './PosterArt';
import { T } from './T';

export interface EventCardProps {
  title: string;
  color?: PosterColor;
  /** Photo de fond de l'affiche. */
  photo?: PosterCover | null;
  /** Le dessin de l'affiche (selon le type de soirée). */
  motif?: PosterMotif;
  posterHeight?: number;
  badge?: string;
  badgeTone?: 'dark' | 'light';
  /** « Sam. 13 déc. · 20h » */
  when: string;
  where?: string;
  people?: Person[];
  more?: number;
  /** « 12 viennent · 4 peut-être » */
  countLabel?: string;
  /** Note manuscrite posée sur la carte. */
  note?: string;
  href: Href;
  pop?: boolean;
}

/** Une soirée dans la liste « Mes soirées » : affiche + infos. */
export function EventCard({
  title,
  color,
  photo,
  motif,
  posterHeight = 118,
  badge,
  badgeTone,
  when,
  where,
  people,
  more,
  countLabel,
  note,
  href,
  pop,
}: EventCardProps) {
  const router = useRouter();
  return (
      <Pressable
        onPress={() => router.push(href)}
        accessibilityRole="link"
        accessibilityLabel={`${title}, ${when}${where ? `, ${where}` : ''}`}
        style={({ pressed }) => [styles.card, pop && { boxShadow: shadow.pop }, pressed && { opacity: 0.9 }]}
      >
        <EventPoster
          title={title}
          color={color}
          photo={photo}
          motif={motif}
          height={posterHeight}
          titleSize={32}
          badge={badge}
          badgeTone={badgeTone}
          bare
        />
        <View style={styles.body}>
          <View style={{ gap: 2 }}>
            <T variant="bodyStrong">{when}</T>
            {where ? <T variant="caption" color={colors.inkMuted}>{where}</T> : null}
          </View>
          {people?.length || countLabel ? (
            <View style={styles.people}>
              {people?.length ? <AvatarStack people={people} more={more} /> : null}
              {countLabel ? <T variant="captionStrong">{countLabel}</T> : null}
            </View>
          ) : null}
        </View>
        {note ? <HandNote rotate={-6} style={styles.note}>{note}</HandNote> : null}
      </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  body: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 8 },
  people: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  note: { position: 'absolute', right: 14, bottom: 44 },
});
