/**
 * Les conditions d'utilisation : à accepter une fois sur cet appareil, avant le premier message ou la première photo.
 * Le serveur le vérifie aussi (en-tête X-Terms-Accepted) et retient la date.
 */
import { Linking } from 'react-native';
import { TERMS_URL } from '@/api/client';
import { getItem, setItem } from '@/api/storage';
import type { Sheet } from '@/components';

const KEY = 'viens.terms_accepted';

let accepted: boolean | null = null;

async function hasAccepted() {
  accepted ??= (await getItem(KEY).catch(() => null)) === '1';
  return accepted;
}

async function accept() {
  accepted = true;
  // Pas grave si l'appareil ne le retient pas : on redemandera au prochain lancement.
  await setItem(KEY, '1').catch(() => undefined);
}

/** À joindre à l'envoi d'un message ou d'une photo. */
export async function termsHeader(): Promise<Record<string, string>> {
  return (await hasAccepted()) ? { 'X-Terms-Accepted': '1' } : {};
}

/** Fait l'action tout de suite si les conditions sont acceptées ; sinon, les demande d'abord. */
export async function withTerms(open: (sheet: Sheet) => void, action: () => void) {
  if (await hasAccepted()) {
    action();
    return;
  }
  open({
    title: 'On reste sympa ?',
    text: 'Pas d’insultes, de haine ni de harcèlement, et pas de photo de quelqu’un contre son gré. Sinon, le contenu est retiré et le compte peut être fermé.',
    actions: [
      { label: 'Lire les conditions', stay: true, run: () => Linking.openURL(TERMS_URL) },
      { label: 'J’accepte les conditions', primary: true, run: () => accept().then(action) },
    ],
  });
}
