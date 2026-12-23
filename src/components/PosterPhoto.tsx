import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';

/** La photo n'a pas pu s'afficher (lien expiré, hors ligne…) : l'affiche en couleur prend le relais. */
export function usePosterPhoto(photo: string | null | undefined) {
  const [failed, setFailed] = useState<string | null>(null);
  return { uri: photo && photo !== failed ? photo : null, onError: () => setFailed(photo ?? null) };
}

/** La photo choisie par l'organisateur, qui remplit l'affiche. Décorative : le titre dit déjà de quoi il s'agit. */
export function PosterPhoto({ uri, onError }: { uri: string; onError?: () => void }) {
  return <Image source={{ uri }} onError={onError} resizeMode="cover" style={styles.fill} aria-hidden />;
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
});
