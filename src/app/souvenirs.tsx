import { useState } from 'react';
import { Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Link, useRouter, type Href } from 'expo-router';
import { HandNote, IconButton, Screen, T } from '@/components';
import { useSouvenirs } from '@/data/photos';
import type { Souvenir } from '@/data/types';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, posterColors, radius, shadow, stroke } from '@/theme';

const GAP = 10;

/** Où mène une soirée : son album s'il existe, sinon la galerie (à trier pour l'organisateur). */
function hrefOf(s: Souvenir): Href {
  if (s.album) return `/c/${s.code}/album`;
  return s.isHost ? `/soiree/${s.id}/photos` : `/c/${s.code}/galerie`;
}

function photosLabel(s: Souvenir) {
  if (s.album) return `Album · ${s.album} photo${s.album > 1 ? 's' : ''}`;
  return `${s.photos} photo${s.photos > 1 ? 's' : ''}${s.authors > 1 ? ` · par ${s.authors} invités` : ''}`;
}

/** Souvenirs : les photos de toutes mes soirées. */
export default function Souvenirs() {
  const router = useRouter();
  const { data, loading, error, reload } = useSouvenirs();
  const [width, setWidth] = useState(0);

  if (!data && loading) return <LoadingScreen />;
  if (!data) return <ErrorScreen message={error ?? 'Souvenirs introuvables.'} onRetry={reload} />;

  const [latest, ...others] = data;
  const total = data.reduce((sum, s) => sum + s.photos, 0);
  const half = Math.floor((width - GAP) / 2);

  return (
    <Screen gap={14} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}>
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ flex: 1 }}>
          <T variant="screenTitle" accessibilityRole="header">Souvenirs</T>
          <T variant="body" color={colors.inkMuted}>
            {data.length
              ? `${total} photo${total > 1 ? 's' : ''} sur ${data.length} soirée${data.length > 1 ? 's' : ''}`
              : 'Les photos de tes soirées arrivent ici'}
          </T>
        </View>
      </View>

      {latest ? (
        <Link href={hrefOf(latest)} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`${latest.title}, ${photosLabel(latest)}`} style={styles.featured}>
            <View style={styles.covers}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.coverCell, { backgroundColor: posterColors[latest.color] }, i < 2 && styles.coverDivider]}>
                  {latest.covers[i] ? <Image source={{ uri: latest.covers[i] }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                </View>
              ))}
            </View>
            <View style={styles.featuredFoot}>
              <View style={{ flex: 1 }}>
                <T variant="cardTitle" numberOfLines={1}>{latest.title}</T>
                <T variant="small" color={colors.inkMuted}>
                  {`${latest.photos} photo${latest.photos > 1 ? 's' : ''}${latest.authors > 1 ? ` · par ${latest.authors} invités` : ''}`}
                </T>
              </View>
              <View style={[styles.pill, { backgroundColor: latest.album ? colors.lime : colors.tangerine }]}>
                <T variant="captionStrong">
                  {latest.album ? `Album · ${latest.album}` : latest.isHost ? 'Créer l’album' : 'Voir les photos'}
                </T>
              </View>
            </View>
          </Pressable>
        </Link>
      ) : (
        <View style={styles.empty}>
          <T variant="bodyStrong">Pas encore de photo</T>
          <T variant="small" color={colors.inkSoft}>
            Après une soirée, partage le lien pour ajouter des photos : tes invités envoient les leurs, sans compte.
          </T>
          <HandNote rotate={-4} size={22} style={{ alignSelf: 'flex-end' }}>
            même les floues !
          </HandNote>
        </View>
      )}

      {others.length ? (
        <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {half > 0 &&
            others.map((s) => (
              <Link key={s.id} href={hrefOf(s)} asChild>
                <Pressable accessibilityRole="link" accessibilityLabel={`${s.title}, ${photosLabel(s)}`} style={[styles.card, { width: half }]}>
                  <View style={[styles.cardCover, { backgroundColor: posterColors[s.color] }]}>
                    {s.covers[0] ? <Image source={{ uri: s.covers[0] }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                  </View>
                  <View style={styles.cardFoot}>
                    <T variant="label" numberOfLines={1}>{s.title}</T>
                    <T variant="small" color={colors.inkMuted} numberOfLines={1}>{photosLabel(s)}</T>
                  </View>
                </Pressable>
              </Link>
            ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featured: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 22,
    boxShadow: shadow.pop,
    overflow: 'hidden',
  },
  covers: { flexDirection: 'row', height: 120 },
  coverCell: { flex: 1, overflow: 'hidden' },
  coverDivider: { borderRightWidth: stroke, borderColor: colors.ink },
  featuredFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: stroke,
    borderColor: colors.ink,
  },
  pill: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  card: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    overflow: 'hidden',
  },
  cardCover: { height: 104, borderBottomWidth: stroke, borderColor: colors.ink, overflow: 'hidden' },
  cardFoot: { paddingHorizontal: 12, paddingVertical: 10 },
  empty: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 6,
  },
});
