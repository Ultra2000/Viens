import { useState } from 'react';
import { Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EventPoster, HandNote, IconButton, partyMotif, Screen, T } from '@/components';
import { de, formatLong } from '@/data/format';
import { shareLink } from '@/data/notify';
import { usePhotoGallery } from '@/data/photos';
import type { PartyPhoto } from '@/data/types';
import { AppOnly } from '@/screens/AppInvite';
import { PhotoViewer } from '@/screens/PhotoViewer';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, radius, stroke } from '@/theme';

const GAP = 8;

/**
 * L'album souvenir d'une soirée : les photos choisies par l'organisateur, dans l'ordre de la soirée.
 * Visible par tous ceux qui ont le lien (kichill.com/c/<code>/album).
 */
export default function AlbumSouvenir() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <AppOnly code={code} title="L’album souvenir est dans l’app">
      <AlbumSouvenirPage />
    </AppOnly>
  );
}

function AlbumSouvenirPage() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const { data, setData, loading, error, reload } = usePhotoGallery(code, { album: true });
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState<PartyPhoto | null>(null);

  if (!data && loading) return <LoadingScreen />;
  if (!data) return <ErrorScreen message={error ?? 'Album introuvable.'} onRetry={reload} />;

  const album = data;
  const [cover, ...rest] = album.photos;
  const half = Math.floor((width - GAP) / 2);
  // La première photo en grand, à ses proportions (sans dépasser un carré un peu haut).
  const coverHeight = cover?.width && cover.height ? Math.min(width * (cover.height / cover.width), width * 1.25) : width * 0.75;
  const day = album.at ? formatLong(album.at).split(' · ')[0] : null;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace(album.partyId ? `/soiree/${album.partyId}` : `/c/${code}`);
  }

  return (
    <Screen
      gap={14}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}
      footer={
        <View style={{ gap: 8 }}>
          {album.partyId ? (
            <Button variant="secondary" icon="edit" href={`/soiree/${album.partyId}/photos`}>
              {album.photos.length ? 'Modifier l’album' : 'Choisir les photos'}
            </Button>
          ) : null}
          {album.photos.length ? (
            <Button icon="share" shadowColor={colors.tangerine} onPress={() => shareLink(`L’album de ${album.title}`, `${album.shareUrl}/album`)}>
              Partager l’album
            </Button>
          ) : (
            <Button variant={album.partyId ? 'ghost' : 'primary'} href={`/c/${code}/galerie`}>
              Voir toutes les photos
            </Button>
          )}
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={back} />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header">Album souvenir</T>
          <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
            {`${album.photos.length} photo${album.photos.length > 1 ? 's' : ''}${day ? ` · ${day.toLowerCase()}` : ''}`}
          </T>
        </View>
      </View>

      <EventPoster title={album.title} color={album.color} photo={album.cover} motif={partyMotif(album.kind)} height={110} titleSize={32} note="souvenirs" pop />

      {cover ? (
        <View style={{ gap: GAP }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 ? (
            <>
              <Tile photo={cover} width={width} height={coverHeight} onPress={() => setOpen(cover)} />
              <View style={styles.grid}>
                {rest.map((photo) => (
                  <Tile key={photo.id} photo={photo} width={half} height={half} onPress={() => setOpen(photo)} />
                ))}
              </View>
            </>
          ) : null}
        </View>
      ) : (
        <View style={styles.empty}>
          <T variant="bodyStrong">L’album n’est pas encore prêt</T>
          <T variant="small" color={colors.inkSoft}>
            {album.partyId
              ? 'Choisis tes photos préférées dans la galerie : elles formeront l’album souvenir.'
              : 'L’organisateur choisit les plus belles photos. En attendant, la galerie est ouverte.'}
          </T>
        </View>
      )}

      {album.photos.length > 2 ? (
        <HandNote rotate={-3} size={24} style={{ alignSelf: 'center' }}>
          on remet ça quand ?
        </HandNote>
      ) : null}

      <PhotoViewer
        code={code}
        partyId={album.partyId}
        photo={open}
        onClose={() => setOpen(null)}
        onChanged={(goneId) => (goneId ? setData({ ...album, photos: album.photos.filter((p) => p.id !== goneId) }) : reload())}
      />
    </Screen>
  );
}

function Tile({ photo, width, height, onPress }: { photo: PartyPhoto; width: number; height: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={`Photo ${de(photo.author.name)}`}
      style={[styles.tile, { width, height }]}
    >
      <Image source={{ uri: width > 300 ? photo.url : photo.thumbUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.lilac,
  },
  empty: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 6,
  },
});
