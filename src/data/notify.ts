import { Alert, Platform, Share } from 'react-native';

/** Message simple, qui marche aussi sur le web (Alert y est muet). */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    globalThis.alert?.(message ? `${title}\n\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}

/** Partage natif du lien ; copie dans le presse-papiers sur le web si besoin. */
export async function shareLink(title: string, url: string) {
  const message = `${title} : tu viens ? ${url}`;
  try {
    if (Platform.OS === 'web') {
      const nav = globalThis.navigator as Navigator | undefined;
      if (nav?.share) {
        await nav.share({ title, text: message, url });
        return;
      }
      await nav?.clipboard?.writeText(url);
      notify('Lien copié', url);
      return;
    }
    await Share.share({ message });
  } catch {
    // Partage annulé par l'utilisateur : rien à faire.
  }
}
