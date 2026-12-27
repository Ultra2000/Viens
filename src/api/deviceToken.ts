import { Platform } from 'react-native';
import { uuid } from 'expo';

/**
 * Un jeton secret créé par l'appareil avant d'envoyer une réponse, long et impossible à deviner.
 * Si le réseau coupe après l'envoi, la même réponse repart avec le même jeton :
 * le serveur reconnaît la personne au lieu de la compter deux fois.
 */
export function newDeviceToken(): string {
  if (Platform.OS === 'web') {
    // crypto.randomUUID n'existe pas en http sur le réseau local ; getRandomValues, si.
    return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${uuid.v4()}${uuid.v4()}`.replace(/-/g, '').toLowerCase();
}
