import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { colors, posterAccent, posterColors, radius, shadow, stroke, type PosterColor } from '@/theme';
import { T } from './T';

export interface PastEventCardProps {
  title: string;
  color: PosterColor;
  /** « Sam. 13 déc. · 14 venus » */
  details: string;
  /** « 86 photos · album à créer », « Album souvenir prêt »… */
  tag: string;
  /** L'étiquette appelle à agir (album à créer) : fond lime. */
  tagHighlight?: boolean;
  href: Href;
  pop?: boolean;
}

/** Une soirée passée, en carte compacte : un bout d'affiche à gauche, l'état des photos à droite. */
export function PastEventCard({ title, color, details, tag, tagHighlight, href, pop }: PastEventCardProps) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="link"
      accessibilityLabel={`${title}, ${details}, ${tag}`}
      style={({ pressed }) => [styles.card, pop && { boxShadow: shadow.pop }, pressed && { opacity: 0.9 }]}
    >
      <View style={[styles.poster, { backgroundColor: posterColors[color] }]}>
        <Svg width={92} height={104} viewBox="0 0 92 104" style={StyleSheet.absoluteFill} aria-hidden>
          <Circle cx={70} cy={18} r={30} fill={colors.ink} />
          <Circle cx={34} cy={80} r={16} fill={posterAccent[color]} stroke={colors.ink} strokeWidth={1.5} />
        </Svg>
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
  poster: { width: 92, borderRightWidth: stroke, borderColor: colors.ink, overflow: 'hidden' },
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
