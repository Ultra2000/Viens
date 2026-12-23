import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Icon, T } from '@/components';
import { pickPhoto, type PickedPhoto } from '@/data/photos';
import { colors, radius, stroke } from '@/theme';

/** Mettre, changer ou retirer la photo de fond de l'affiche. Facultatif : la couleur suffit. */
export function PosterPhotoButtons({ has, onPick, onRemove }: { has: boolean; onPick: (photo: PickedPhoto) => void; onRemove: () => void }) {
  const [error, setError] = useState<string | null>(null);

  async function choose() {
    setError(null);
    try {
      const photo = await pickPhoto();
      if (photo) onPick(photo);
    } catch {
      setError('Impossible d’ouvrir cette photo. Essaie avec une autre.');
    }
  }

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={choose} style={({ pressed }) => [styles.add, pressed && { opacity: 0.8 }]}>
          <Icon name="image" size={16} />
          <T variant="captionStrong">{has ? 'Changer la photo' : 'Mettre une photo en fond'}</T>
        </Pressable>
        {has ? <Chip onPress={onRemove}>Retirer la photo</Chip> : null}
      </View>
      {error || has ? (
        <T variant="small" color={error ? colors.danger : colors.inkMuted}>
          {error ?? 'Visible par tous ceux qui ont le lien. La couleur reste derrière le titre.'}
        </T>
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
