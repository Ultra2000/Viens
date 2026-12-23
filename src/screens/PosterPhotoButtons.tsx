import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Icon, T, type PosterMotif } from '@/components';
import { pickPhoto, type PickedPhoto } from '@/data/photos';
import type { PosterCover } from '@/data/types';
import { colors, radius, stroke, type PosterColor } from '@/theme';
import { PosterPhotoPlacer, type PhotoPlace } from './PosterPhotoPlacer';

export interface PosterPhotoButtonsProps {
  /** La photo montrée en ce moment ; nulle : affiche en couleur. */
  photo: PosterCover | null;
  title: string;
  color: PosterColor;
  motif: PosterMotif;
  onPick: (photo: PickedPhoto) => void;
  onPlace: (place: PhotoPlace) => void;
  onRemove: () => void;
}

/** Une photo tout juste choisie, au format de l'affiche ; au centre tant qu'on ne l'a pas déplacée. */
export function pickedCover(photo: PickedPhoto, place: PhotoPlace | null): PosterCover {
  return { url: photo.uri, width: photo.width, height: photo.height, x: place?.x ?? 50, y: place?.y ?? 50 };
}

/** Mettre, changer, déplacer ou retirer la photo de fond de l'affiche. Facultatif : la couleur suffit. */
export function PosterPhotoButtons({ photo, title, color, motif, onPick, onPlace, onRemove }: PosterPhotoButtonsProps) {
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [placing, setPlacing] = useState(false);

  async function choose() {
    setError(null);
    setOpening(true);
    try {
      const picked = await pickPhoto();
      if (picked) onPick(picked);
    } catch {
      setError('Impossible d’ouvrir cette photo. Essaie avec une autre.');
    } finally {
      setOpening(false);
    }
  }

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: opening }}
          disabled={opening}
          onPress={choose}
          style={({ pressed }) => [styles.add, (pressed || opening) && { opacity: 0.6 }]}
        >
          <Icon name="image" size={16} />
          <T variant="captionStrong">{photo ? 'Changer la photo' : 'Mettre une photo en fond'}</T>
        </Pressable>
        {photo?.width && photo.height ? <Chip onPress={() => setPlacing(true)}>Déplacer</Chip> : null}
        {photo ? <Chip onPress={onRemove}>Retirer</Chip> : null}
      </View>
      {error || photo ? (
        <T variant="small" color={error ? colors.danger : colors.inkMuted}>
          {error ?? 'Visible par tous ceux qui ont le lien. La couleur reste derrière le titre.'}
        </T>
      ) : null}
      {photo ? (
        <PosterPhotoPlacer
          visible={placing}
          photo={photo}
          title={title}
          color={color}
          motif={motif}
          onClose={() => setPlacing(false)}
          onPlace={(place) => {
            onPlace(place);
            setPlacing(false);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderStyle: 'dashed',
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
});
