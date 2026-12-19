import { Linking, Platform } from 'react-native';
import { guestHeaders } from './store';

const IOS_URL = process.env.EXPO_PUBLIC_IOS_STORE_URL;
const ANDROID_URL = process.env.EXPO_PUBLIC_ANDROID_STORE_URL;

/**
 * Sur le web, l'invité voit l'invitation et répond ; la discussion et les photos sont dans l'app.
 * Actif seulement quand l'app est sur les deux stores : sinon, une partie des invités
 * n'aurait plus aucun moyen d'y accéder, et le web garde tout.
 */
export const LITE_WEB = Platform.OS === 'web' && !!IOS_URL && !!ANDROID_URL;

export interface Store {
  label: string;
  url: string;
}

/** Le store de ce téléphone, ou les deux sur un ordinateur. */
export function stores(): Store[] {
  const ios = { label: 'App Store', url: IOS_URL ?? '' };
  const android = { label: 'Google Play', url: ANDROID_URL ?? '' };
  const agent = globalThis.navigator?.userAgent ?? '';
  if (/android/i.test(agent)) return [android];
  if (/iphone|ipad|ipod/i.test(agent)) return [ios];
  return [ios, android];
}

export function openStore(store: Store) {
  return Linking.openURL(store.url);
}

/**
 * Ouvre la soirée dans l'app installée. Le jeton d'invité suit (g), avec la clé des complices (k) :
 * la réponse donnée sur le web est retrouvée, sans doublon dans la liste des invités.
 */
export async function openInApp(code: string) {
  const { guestToken, giftKey } = await guestHeaders(code);
  const params = new URLSearchParams();
  if (guestToken) params.set('g', guestToken);
  if (giftKey) params.set('k', giftKey);
  const query = params.toString();
  globalThis.location?.assign(`kichill://c/${encodeURIComponent(code)}${query ? `?${query}` : ''}`);
}
