/**
 * Petit stockage clé-valeur pour les jetons.
 * Trousseau sécurisé sur iOS et Android, localStorage sur le web
 * (expo-secure-store ne fonctionne pas dans un navigateur).
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Clés autorisées : lettres, chiffres, « . », « - », « _ ». */
function safeKey(key: string) {
  return key.replace(/[^A-Za-z0-9._-]/g, '_');
}

export async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(safeKey(key)) ?? null;
  return SecureStore.getItemAsync(safeKey(key));
}

export async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(safeKey(key), value);
    return;
  }
  await SecureStore.setItemAsync(safeKey(key), value);
}

export async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.removeItem(safeKey(key));
    return;
  }
  await SecureStore.deleteItemAsync(safeKey(key));
}
