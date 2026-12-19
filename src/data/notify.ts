import { Alert, Linking, Platform, Share } from 'react-native';
import { API_URL } from '@/api/client';

/** Message simple, qui marche aussi sur le web (Alert y est muet). */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    globalThis.alert?.(message ? `${title}\n\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}

/**
 * Demande une confirmation. Résout à true si l'utilisateur confirme.
 * Le bouton est rouge sur iOS quand l'action est destructive (par défaut).
 */
export function confirmAction(title: string, message: string, actionLabel: string, destructive = true, cancelLabel = 'Annuler'): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(`${title}

${message}`) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        { text: actionLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** Partage natif du lien d'une soirée ; copie dans le presse-papiers sur le web si besoin. */
export function shareLink(title: string, url: string) {
  return shareMessage(title, `${title} : tu viens ? ${url}`, url);
}

/** Partage natif d'un message qui contient un lien ; copie le message sur le web si besoin. */
export async function shareMessage(title: string, message: string, url: string) {
  try {
    if (Platform.OS === 'web') {
      const nav = globalThis.navigator as Navigator | undefined;
      if (nav?.share) {
        await nav.share({ title, text: message, url });
        return;
      }
      await nav?.clipboard?.writeText(message);
      notify('Message copié', message);
      return;
    }
    await Share.share({ message });
  } catch {
    // Partage annulé par l'utilisateur : rien à faire.
  }
}

/**
 * Ouvre la soirée en fichier agenda (.ics) servi par l'API.
 * Sur iPhone, Safari propose « Ajouter au calendrier » ; ailleurs, le fichier s'ouvre
 * avec l'agenda. Pas de module natif : marche aussi dans Expo Go et sur le web.
 */
export async function addToCalendar(code: string) {
  try {
    await Linking.openURL(`${API_URL}/invitations/${encodeURIComponent(code)}/calendar.ics`);
  } catch {
    notify('Impossible d’ouvrir l’agenda', 'Réessaie dans un instant.');
  }
}
