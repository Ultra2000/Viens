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

/** Demande une confirmation (bouton destructif en rouge sur iOS). Résout à true si l'utilisateur confirme. */
export function confirmAction(title: string, message: string, actionLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(`${title}

${message}`) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
        { text: actionLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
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
