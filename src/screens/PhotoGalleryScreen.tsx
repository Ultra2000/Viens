import { useState } from 'react';
import { Image, Modal, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar, Button, HandNote, IconButton, Screen, T } from '@/components';
import { formatAgo } from '@/data/format';
import { confirmAction, notify } from '@/data/notify';
import { deletePhoto, refreshPartyCounts, saveAlbum, usePhotoGallery } from '@/data/photos';
import type { PartyPhoto } from '@/data/types';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, posterColors, radius, stroke } from '@/theme';

const COLUMNS = 3;
const GAP = 8;

/**
 * 13 · Galerie photo.
 * partyId : l'organisateur, qui choisit les photos de l'album souvenir. Sans : un invité, avec le lien.
 */
export function PhotoGalleryScreen({ code, partyId }: { code: string; partyId?: string }) {
  const router = useRouter();
  /** Largeur de la grille, mesurée : 3 photos par ligne quelle que soit la largeur de l'écran. */
  const [gridWidth, setGridWidth] = useState(0);
  const { data, setData, loading, error, reload } = usePhotoGallery(code);
  /** La sélection de l'album en cours ; null : celle qui est enregistrée. */
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [open, setOpen] = useState<PartyPhoto | null>(null);
  const [saving, setSaving] = useState(false);
  const isHost = !!partyId;

  if (!data && loading) return <LoadingScreen />;
  if (!data) return <ErrorScreen message={error ?? 'Photos introuvables.'} onRetry={reload} />;

  const gallery = data;
  const album = picked ?? new Set(gallery.photos.filter((p) => p.inAlbum).map((p) => p.id));
  const size = Math.floor((gridWidth - GAP * (COLUMNS - 1)) / COLUMNS);
  const accent = posterColors[gallery.color];
  const [first, second, ...others] = gallery.authors;
  const by = first
    ? `par ${first}${second ? (others.length ? `, ${second} et ${others.length} autre${others.length > 1 ? 's' : ''}` : ` et ${second}`) : ''}`
    : null;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace(partyId ? `/soiree/${partyId}` : `/c/${code}`);
  }

  function toggle(photo: PartyPhoto) {
    const next = new Set(album);
    if (next.has(photo.id)) next.delete(photo.id);
    else next.add(photo.id);
    setPicked(next);
  }

  async function createAlbum() {
    setSaving(true);
    try {
      const count = await saveAlbum(partyId!, [...album]);
      setData({ ...gallery, photos: gallery.photos.map((p) => ({ ...p, inAlbum: album.has(p.id) })) });
      setPicked(null);
      notify('Album souvenir enregistré', `${count} photo${count > 1 ? 's' : ''} gardée${count > 1 ? 's' : ''}.`);
    } catch (e) {
      notify('Impossible d’enregistrer l’album', e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  async function remove(photo: PartyPhoto) {
    const ok = await confirmAction('Retirer cette photo ?', 'Elle disparaît de la galerie pour tout le monde.', 'Retirer');
    if (!ok) return;
    try {
      await deletePhoto(code, photo.id);
      setOpen(null);
      setData({
        ...gallery,
        photos: gallery.photos.filter((p) => p.id !== photo.id),
      });
      refreshPartyCounts();
    } catch (e) {
      notify('Impossible de retirer la photo', e instanceof Error ? e.message : undefined);
    }
  }

  const selected = gallery.photos.filter((p) => album.has(p.id)).length;
  const changed = gallery.photos.some((p) => p.inAlbum !== album.has(p.id));

  return (
    <Screen
      gap={12}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}
      footer={
        <View style={{ gap: 8 }}>
          {gallery.canAdd ? (
            <Button variant="secondary" icon="plus" href={`/c/${code}/photos`}>
              Ajouter mes photos
            </Button>
          ) : null}
          {isHost && gallery.photos.length ? (
            <Button onPress={createAlbum} disabled={!changed || saving} shadowColor={colors.tangerine}>
              {saving
                ? 'Enregistrement…'
                : selected === 0
                  ? changed
                    ? 'Vider l’album souvenir'
                    : 'Choisis des photos pour l’album'
                  : `${changed ? 'Créer l’album souvenir' : 'Album souvenir'} · ${selected} photo${selected > 1 ? 's' : ''}`}
            </Button>
          ) : null}
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={back} />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header">
            {`Photos · ${gallery.photos.length}`}
          </T>
          <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
            {by ? `${gallery.title} · ${by}` : gallery.title}
          </T>
        </View>
      </View>

      {gallery.photos.length ? (
        <>
          {isHost ? (
            <T variant="small" color={colors.inkSoft}>
              Touche les photos à garder pour l’album souvenir. Appui long pour l’agrandir.
            </T>
          ) : null}
          <View style={styles.grid} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
            {size > 0 && gallery.photos.map((photo, i) => {
              const on = isHost && album.has(photo.id);
              return (
                <Pressable
                  key={photo.id}
                  onPress={() => (isHost ? toggle(photo) : setOpen(photo))}
                  onLongPress={() => setOpen(photo)}
                  accessibilityRole={isHost ? 'checkbox' : 'imagebutton'}
                  accessibilityState={isHost ? { checked: on } : undefined}
                  accessibilityLabel={`Photo ${i + 1}, de ${photo.author.name}${on ? ', choisie pour l’album' : ''}`}
                  style={[styles.tile, { width: size, height: size, borderWidth: on ? 3 : stroke }]}
                >
                  <Image source={{ uri: photo.thumbUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  {on ? (
                    <View style={styles.check}>
                      <T variant="captionStrong" color={colors.surface}>✓</T>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <View style={[styles.empty, { backgroundColor: accent }]}>
          <T variant="bodyStrong">Pas encore de photo</T>
          <T variant="small">
            {gallery.canAdd
              ? isHost
                ? 'Partage le lien pour ajouter des photos : tes invités envoient les leurs, sans compte.'
                : 'Sois le premier à partager les tiennes !'
              : 'Les photos s’ajoutent une fois la soirée commencée.'}
          </T>
          <HandNote rotate={-4} size={22} color={colors.ink} style={{ alignSelf: 'flex-end' }}>
            même les floues !
          </HandNote>
        </View>
      )}

      <Modal visible={!!open} animationType="fade" transparent onRequestClose={() => setOpen(null)}>
        {open ? (
          <View style={styles.viewer}>
            <Image
              source={{ uri: open.url }}
              style={styles.full}
              resizeMode="contain"
              accessibilityLabel={`Photo de ${open.author.name}`}
            />
            <View style={styles.viewerBar}>
              <Avatar person={open.author} size={32} />
              <View style={{ flex: 1 }}>
                <T variant="label" color={colors.surface}>{open.author.name}</T>
                <T variant="small" color={colors.surface}>{formatAgo(open.at)}</T>
              </View>
              {open.mine ? (
                <Button variant="secondary" onPress={() => remove(open)} style={{ paddingHorizontal: 14 }}>
                  Retirer
                </Button>
              ) : null}
              <IconButton icon="close" label="Fermer" onPress={() => setOpen(null)} />
            </View>
          </View>
        ) : null}
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: {
    borderRadius: 14,
    borderColor: colors.ink,
    overflow: 'hidden',
    backgroundColor: colors.lilac,
  },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.ink,
    borderWidth: stroke,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.xl,
    padding: 16,
    gap: 6,
  },
  viewer: { flex: 1, backgroundColor: 'rgba(23,19,42,0.96)', justifyContent: 'center' },
  full: { flex: 1, margin: 12 },
  viewerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
  },
});
