import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon, partyMotif, PosterArt, T } from '@/components';
import { KINDS } from '@/data/partyKinds';
import { colors, posterColors, radius, shadow, stroke } from '@/theme';

/** Rien de prévu : des modèles de soirée à toucher (la création s'ouvre préremplie), et le code reçu d'un hôte. */
export function PartyIdeas() {
  const router = useRouter();
  return (
    <View style={styles.grid}>
      {KINDS.map((k) => (
        <Pressable
          key={k.id}
          accessibilityRole="link"
          accessibilityLabel={`Organiser : ${k.label}`}
          onPress={() => router.push({ pathname: '/creer', params: { kind: k.id, color: k.color } })}
          style={({ pressed }) => [styles.tile, styles.poster, { backgroundColor: posterColors[k.color] }, pressed && styles.sunk]}
        >
          <PosterArt motif={partyMotif(k.id)} color={k.color} size={68} style={styles.art} />
          <T variant="cardTitle" numberOfLines={1} style={styles.label}>
            {k.label}
          </T>
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push('/code')}
        style={({ pressed }) => [styles.tile, styles.code, pressed && { opacity: 0.7 }]}
      >
        <Icon name="users" size={22} strokeWidth={2} />
        <T variant="label" style={{ textAlign: 'center' }}>{'Tu as un code\nde soirée ?'}</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '45%', flexGrow: 1, height: 112, borderWidth: stroke, borderColor: colors.ink, borderRadius: radius.xl },
  poster: { overflow: 'hidden', boxShadow: shadow.popSm },
  art: { position: 'absolute', right: 8, top: 6 },
  label: { position: 'absolute', left: 14, right: 10, bottom: 10, fontSize: 19, lineHeight: 23 },
  code: { alignItems: 'center', justifyContent: 'center', gap: 6, borderStyle: 'dashed' },
  sunk: { transform: [{ translateX: 2 }, { translateY: 2 }], boxShadow: 'none' },
});
