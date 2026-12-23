import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { PosterCover } from '@/data/types';

/** La photo n'a pas pu s'afficher (lien expiré, hors ligne…) : l'affiche en couleur prend le relais. */
export function usePosterPhoto(photo: PosterCover | null | undefined) {
  const [failed, setFailed] = useState<string | null>(null);
  return { photo: photo && photo.url !== failed ? photo : null, onError: () => setFailed(photo?.url ?? null) };
}

/** Taille de la photo quand elle remplit un cadre, et ce qui dépasse de chaque côté. Nulle : taille inconnue. */
export function fillFrame(photo: PosterCover, frame: { width: number; height: number }) {
  if (!photo.width || !photo.height || !frame.width || !frame.height) return null;
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height);
  const width = photo.width * scale;
  const height = photo.height * scale;
  return { width, height, overX: width - frame.width, overY: height - frame.height };
}

/**
 * La photo choisie par l'organisateur, qui remplit l'affiche, placée comme il l'a réglée.
 * Décorative : le titre dit déjà de quoi il s'agit.
 */
export function PosterPhoto({ photo, onError }: { photo: PosterCover; onError?: () => void }) {
  const [frame, setFrame] = useState<{ width: number; height: number } | null>(null);
  const fill = frame && fillFrame(photo, frame);
  return (
    <View
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(e) => setFrame({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      aria-hidden
    >
      {frame ? (
        <Image
          source={{ uri: photo.url }}
          onError={onError}
          resizeMode="cover"
          style={
            fill
              ? { position: 'absolute', width: fill.width, height: fill.height, left: (-fill.overX * photo.x) / 100, top: (-fill.overY * photo.y) / 100 }
              : styles.fill
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
});
