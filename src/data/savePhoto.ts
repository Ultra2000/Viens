/**
 * Enregistrer une photo de la soirée dans la pellicule du téléphone.
 * On demande seulement le droit d'ajouter, jamais de lire les photos.
 */
import { File, Paths } from 'expo-file-system';
import { requestPermissionsAsync, saveToLibraryAsync } from 'expo-media-library/legacy';
import type { PartyPhoto } from './types';

/** « denied » : l'accès est refusé, il faut passer par les réglages du téléphone. */
export async function savePhoto(photo: PartyPhoto): Promise<'saved' | 'denied'> {
  const { granted } = await requestPermissionsAsync(true, []);
  if (!granted) return 'denied';
  const file = await File.downloadFileAsync(photo.url, new File(Paths.cache, `kichill-${photo.id}.jpg`), { idempotent: true });
  try {
    await saveToLibraryAsync(file.uri);
  } finally {
    // La copie de travail ne sert plus.
    try {
      file.delete();
    } catch {
      // Le téléphone videra son cache tout seul.
    }
  }
  return 'saved';
}
