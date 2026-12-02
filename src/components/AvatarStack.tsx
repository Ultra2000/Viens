import { StyleSheet, View } from 'react-native';
import { colors, posterColors, radius, stroke, type PosterColor } from '@/theme';
import { T } from './T';

export interface Person {
  initials: string;
  name?: string;
  color?: PosterColor | 'white';
}

export function avatarColor(c: Person['color']) {
  return !c || c === 'white' ? colors.surface : posterColors[c];
}

export function Avatar({ person, size = 30 }: { person: Person; size?: number }) {
  return (
    <View
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(person.color) }]}
      accessibilityLabel={person.name}
    >
      <T style={{ fontSize: size * 0.37, lineHeight: size * 0.45 }} variant="smallBold">
        {person.initials}
      </T>
    </View>
  );
}

export interface AvatarStackProps {
  people: Person[];
  /** Nombre de personnes en plus, affiché « +10 ». */
  more?: number;
  size?: number;
}

export function AvatarStack({ people, more, size = 30 }: AvatarStackProps) {
  return (
    <View style={styles.row}>
      {people.map((p, i) => (
        <View key={p.initials + i} style={i > 0 ? { marginLeft: -8 } : null}>
          <Avatar person={p} size={size} />
        </View>
      ))}
      {more ? (
        <View style={{ marginLeft: -8 }}>
          <Avatar person={{ initials: `+${more}`, color: 'white' }} size={size} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  avatar: {
    borderWidth: stroke,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
});
