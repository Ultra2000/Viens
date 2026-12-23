import { StyleSheet, TextInput, View } from 'react-native';
import { PosterArt, PosterPhoto, T, usePosterPhoto, type PosterMotif } from '@/components';
import type { PosterCover } from '@/data/types';
import { colors, fonts, posterColors, radius, shadow, stroke, type PosterColor } from '@/theme';

export interface PosterTitleFieldProps {
  value: string;
  onChange: (title: string) => void;
  color: PosterColor;
  motif: PosterMotif;
  /** Photo de fond : le titre passe sur une étiquette de la couleur choisie. */
  photo?: PosterCover | null;
}

/** L'affiche de la soirée qu'on crée, avec son titre à écrire directement dessus. */
export function PosterTitleField({ value, onChange, color, motif, photo }: PosterTitleFieldProps) {
  const cover = usePosterPhoto(photo);
  return (
    <View style={[styles.cover, { backgroundColor: posterColors[color] }, cover.photo ? { height: 190 } : null]}>
      {cover.photo ? (
        <PosterPhoto photo={cover.photo} onError={cover.onError} />
      ) : (
        <PosterArt motif={motif} color={color} size={112} style={styles.art} />
      )}
      <View style={styles.label}>
        <T variant="smallBold">Nom de la soirée</T>
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        accessibilityLabel="Nom de la soirée"
        maxLength={40}
        style={[styles.input, cover.photo ? [styles.inputLabel, { backgroundColor: posterColors[color] }] : null]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    height: 120,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 22,
    boxShadow: shadow.pop,
    overflow: 'hidden',
  },
  art: { position: 'absolute', right: 4, top: 4 },
  label: {
    position: 'absolute',
    left: 16,
    top: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  input: {
    position: 'absolute',
    left: 14,
    right: 90,
    bottom: 8,
    fontFamily: fonts.display,
    fontSize: 34,
    letterSpacing: -1,
    color: colors.ink,
    padding: 0,
  },
  inputLabel: {
    left: 12,
    right: 12,
    bottom: 12,
    fontSize: 26,
    letterSpacing: -0.8,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
});
