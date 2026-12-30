/**
 * Photos de la soirée : la galerie (avec le lien), l'envoi depuis la pellicule, l'album souvenir.
 *
 * Avant l'envoi, chaque photo est réduite (2000 px au plus, JPEG) : l'envoi est rapide,
 * le serveur reste léger, et ça passe sous les limites d'envoi de PHP.
 */
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { API_URL, ApiError, limitMessage, request } from '@/api/client';
import { authToken, useSession } from './session';
import { guestHeaders, loadParties, putParty } from './store';
import { termsHeader } from './terms';
import type { Party, PartyPhoto, PhotoGallery, Souvenir } from './types';

/** Plus grand côté d'une photo envoyée. */
const MAX_SIDE = 2000;

/** Une photo choisie, prête à partir. */
export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
}

/** album : l'album souvenir seul, dans l'ordre de la soirée. */
export function usePhotoGallery(code: string | undefined, { album = false }: { album?: boolean } = {}) {
  const [data, setData] = useState<PhotoGallery | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Incrémenté pour recharger. */
  const [version, setVersion] = useState(0);
  /** Le compte est relu au démarrage : avant, l'organisateur serait pris pour un invité. */
  const ready = useSession().status !== 'loading';

  useEffect(() => {
    if (!code || !ready) return;
    let current = true;
    guestHeaders(code)
      .then((headers) => request<PhotoGallery>(`/invitations/${code}/photos${album ? '?album=1' : ''}`, headers))
      .then((gallery) => {
        if (!current) return;
        setData(gallery);
        setError(null);
      })
      .catch((e) => {
        if (!current) return;
        setError(e instanceof ApiError && e.status === 404 ? 'Introuvable.' : e instanceof Error ? e.message : 'Une erreur est survenue.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [code, album, version, ready]);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion((v) => v + 1);
  }, []);

  return { data, setData, loading, error, reload };
}

/** « Souvenirs » : mes soirées qui ont des photos. */
export function useSouvenirs() {
  const { status, token } = useSession();
  /** Gardé avec son compte : en changer ne doit pas laisser les souvenirs du précédent à l'écran. */
  const [result, setResult] = useState<{ token: string | null; data: Souvenir[] | null; error: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      request<{ parties: Souvenir[] }>('/me/souvenirs', { token })
        .then((res) => setResult({ token, data: res.parties, error: null }))
        .catch((e) => {
          const error = e instanceof Error ? e.message : 'Une erreur est survenue.';
          setResult((r) => ({ token, data: r?.token === token ? r.data : null, error }));
        })
        .finally(() => setBusy(false)),
    [token],
  );

  // Au retour sur l'onglet aussi : des photos ont pu arriver entre-temps.
  useFocusEffect(
    useCallback(() => {
      if (status !== 'loading') load();
    }, [status, load]),
  );

  const reload = useCallback(() => {
    setBusy(true);
    load();
  }, [load]);

  const mine = result?.token === token ? result : null;
  return { data: mine?.data ?? null, loading: busy || !mine, error: mine?.error ?? null, reload };
}

/** Ouvre la pellicule (aucune autorisation à demander pour choisir des photos). */
export async function pickPhotos(): Promise<PickedPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: 30,
    orderedSelection: true,
    quality: 1,
  });
  if (result.canceled) return [];
  return result.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height }));
}

/**
 * Une seule photo de la pellicule : le fond de l'affiche. Nulle si on referme sans choisir.
 * Déjà réduite et remise droite : ses dimensions servent à la placer sur l'affiche.
 */
export async function pickPhoto(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const photo = result.assets?.[0];
  return photo ? shrink({ uri: photo.uri, width: photo.width, height: photo.height }) : null;
}

/** Réduit la photo et la convertit en JPEG (les HEIC de l'iPhone aussi). */
async function shrink(photo: PickedPhoto): Promise<PickedPhoto> {
  const context = ImageManipulator.manipulate(photo.uri);
  const longest = Math.max(photo.width, photo.height);
  if (longest > MAX_SIDE) {
    if (Platform.OS === 'web') {
      // Sur le web, un côté à null fait échouer la réduction : on calcule les deux.
      const scale = MAX_SIDE / longest;
      context.resize({ width: Math.round(photo.width * scale), height: Math.round(photo.height * scale) });
    } else {
      // Sur téléphone, un seul côté : les proportions restent justes même si la photo est tournée.
      context.resize(photo.width >= photo.height ? { width: MAX_SIDE, height: null } : { width: null, height: MAX_SIDE });
    }
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

/** Envoie une photo réduite. (Multipart : le client JSON habituel ne convient pas.) */
async function send<R>(
  path: string,
  photo: PickedPhoto,
  { token, guestToken, fields = {} }: { token?: string | null; guestToken?: string | null; fields?: Record<string, string> },
): Promise<R> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    form.append('photo', await (await fetch(photo.uri)).blob(), 'photo.jpg');
  } else {
    // React Native envoie le fichier à partir de son adresse locale.
    form.append('photo', { uri: photo.uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  }
  for (const [key, value] of Object.entries(fields)) form.append(key, value);

  const headers: Record<string, string> = { Accept: 'application/json', ...(await termsHeader()) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (guestToken) headers['X-Guest-Token'] = guestToken;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { method: 'POST', headers, body: form });
  } catch {
    throw new ApiError('Impossible de joindre le serveur. Vérifie ta connexion.', 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const errors = (data?.errors ?? {}) as Record<string, string[]>;
    const message =
      response.status === 413
        ? 'Cette photo est trop lourde.'
        : response.status === 429
          ? limitMessage(data?.message)
          : (errors.photo?.[0] ?? errors.name?.[0] ?? (data?.message as string | undefined) ?? 'Une erreur est survenue.');
    throw new ApiError(message, response.status, errors);
  }
  return data as R;
}

/** Ajoute une photo à la galerie. name : le prénom, pour quelqu'un que la soirée ne connaît pas encore. */
export async function uploadPhoto(code: string, picked: PickedPhoto, name: string): Promise<PartyPhoto> {
  return send(`/invitations/${code}/photos`, await shrink(picked), {
    ...(await guestHeaders(code)),
    fields: name.trim() ? { name: name.trim() } : {},
  });
}

/** La photo de fond de l'affiche (celle de pickPhoto), mise ou remplacée par l'organisateur. */
export async function uploadCover(partyId: string, photo: PickedPhoto, place: { x: number; y: number } | null) {
  const fields: Record<string, string> = place ? { x: String(place.x), y: String(place.y) } : {};
  putParty(await send<Party>(`/parties/${partyId}/cover`, photo, { token: authToken(), fields }));
}

/** L'affiche retrouve sa couleur et son dessin. */
export async function removeCover(partyId: string) {
  putParty(await request<Party>(`/parties/${partyId}/cover`, { method: 'DELETE', token: authToken() }));
}

export async function deletePhoto(code: string, photoId: string) {
  await request(`/invitations/${code}/photos/${photoId}`, { method: 'DELETE', ...(await guestHeaders(code)) });
}

/** L'organisateur choisit les photos de l'album souvenir. */
export async function saveAlbum(partyId: string, photoIds: string[]) {
  const res = await request<{ inAlbum: number }>(`/parties/${partyId}/photos/album`, {
    method: 'PUT',
    token: authToken(),
    body: { photoIds },
  });
  return res.inAlbum;
}

/** Après un envoi : les compteurs de « Mes soirées » (bilan de la soirée) se mettent à jour. */
export function refreshPartyCounts() {
  if (authToken()) loadParties();
}
