import { StyleSheet, View } from 'react-native';
import { AvatarStack, T } from '@/components';
import { formatDate, formatHour, formatLong, formatRelative } from '@/data/format';
import type { Invitation } from '@/data/types';
import { colors, posterColors, type PosterColor } from '@/theme';

/** La date, en gros : la première chose qu'on cherche dans une invitation. */
export function WhenBlock({ at, color }: { at: string; color: PosterColor }) {
  return (
    <View accessible accessibilityLabel={`${formatLong(at)}, ${formatRelative(at)}`} style={styles.when}>
      <T variant="posterTitle" color={colors.surface} style={styles.day}>
        {formatDate(at)}
      </T>
      <T variant="label" color={posterColors[color]}>{`${formatHour(at)} · ${formatRelative(at)}`}</T>
    </View>
  );
}

function comingLabel(count: number, asking: boolean, over: boolean) {
  const people = count > 1 ? `${count} personnes` : '1 personne';
  if (over) return `${people} ${count > 1 ? 'étaient' : 'était'} de la partie`;
  if (asking) return count > 1 ? `${count} viennent déjà` : '1 personne vient déjà';
  return count > 1 ? `${count} viennent` : '1 personne vient';
}

/** Qui vient : des initiales et un nombre, jamais les prénoms, car le lien peut circuler. */
export function ComingRow({ invitation, asking, over }: { invitation: Invitation; asking: boolean; over: boolean }) {
  const { coming, counts } = invitation;
  if (!counts.yes) {
    return asking ? <T variant="caption" color={colors.inkMuted}>Pas encore de « oui » : lance le mouvement !</T> : null;
  }
  return (
    <View style={styles.coming}>
      <View aria-hidden>
        <AvatarStack people={coming} more={counts.yes - coming.length} />
      </View>
      <T variant="captionStrong" style={{ flexShrink: 1 }}>{comingLabel(counts.yes, asking, over)}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  when: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 2,
    backgroundColor: colors.ink,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  day: { fontSize: 28, lineHeight: 34, letterSpacing: -0.8 },
  coming: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
});
