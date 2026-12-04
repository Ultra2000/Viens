/**
 * Notifications push : le téléphone donne son jeton Expo à l'API, qui prévient
 * l'organisateur (réponses, votes, cadeau, tirage) et les invités (message à tous).
 *
 * Rien ne se passe sur le web, sur un simulateur sans push, dans Expo Go sur Android
 * (non pris en charge depuis le SDK 53), ni tant que l'app n'est pas liée à un projet EAS.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { request } from '@/api/client';
import { deleteItem, getItem, setItem } from '@/api/storage';
import { authToken, useSession } from './session';

const TOKEN_KEY = 'viens.push_token';

export type PushStatus =
  /** Pas encore demandé : on peut afficher « Activer les notifications ». */
  | 'undetermined'
  | 'granted'
  /** Refusé : il faut passer par les réglages du téléphone. */
  | 'denied'
  /** Web, simulateur, Expo Go Android, ou app pas encore liée à EAS. */
  | 'unsupported';

let status: PushStatus = 'unsupported';
const listeners = new Set<() => void>();

function setStatus(next: PushStatus) {
  status = next;
  listeners.forEach((l) => l());
}

export function usePushStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => status,
  );
}

function projectId(): string | undefined {
  return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

function supported() {
  if (Platform.OS === 'web' || !Device.isDevice) return false;
  if (Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return false;
  return !!projectId();
}

if (Platform.OS !== 'web') {
  // L'app ouverte : on affiche quand même la bannière.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

/**
 * Inscrit ce téléphone. ask = true affiche la demande d'autorisation du système
 * (une seule fois sur iOS : ensuite, il faut passer par les réglages).
 */
export async function registerForPush({ ask }: { ask: boolean }): Promise<PushStatus> {
  if (!supported() || !authToken()) {
    setStatus('unsupported');
    return 'unsupported';
  }
  try {
    if (Platform.OS === 'android') {
      // Avant le jeton, sinon Android 13+ ne pose pas la question.
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Activité',
        // eslint-disable-next-line import/namespace -- exporté par « export * », que la règle ne suit pas
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let permission = await Notifications.getPermissionsAsync();
    if (permission.status !== 'granted' && ask && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (permission.status !== 'granted') {
      const next = permission.canAskAgain ? 'undetermined' : 'denied';
      setStatus(next);
      return next;
    }

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
    await request('/me/push-tokens', {
      method: 'POST',
      token: authToken(),
      body: { token, platform: Platform.OS },
    });
    await setItem(TOKEN_KEY, token);
    setStatus('granted');
    return 'granted';
  } catch (e) {
    if (__DEV__) console.warn('Notifications push indisponibles :', e);
    setStatus('unsupported');
    return 'unsupported';
  }
}

/** À la déconnexion : ce téléphone ne reçoit plus les notifications du compte. */
export async function unregisterPush() {
  const token = await getItem(TOKEN_KEY).catch(() => null);
  if (!token) return;
  await request('/me/push-tokens', { method: 'DELETE', token: authToken(), body: { token } }).catch(() => undefined);
  await deleteItem(TOKEN_KEY);
}

/** Notifications refusées : on ouvre les réglages de l'app. */
export function openNotificationSettings() {
  return Linking.openSettings();
}

/** Remet à zéro la pastille de l'icône (fil d'activité lu). */
export function clearBadge() {
  if (Platform.OS !== 'web') Notifications.setBadgeCountAsync(0).catch(() => undefined);
}

/**
 * À monter une fois (layout racine) : réinscrit le téléphone sans rien demander à
 * chaque ouverture de session, prévient onReceived quand une notification arrive app ouverte,
 * et ouvre l'écran visé quand on touche une notification.
 */
export function usePushNotifications(ready: boolean, onReceived: () => void) {
  const router = useRouter();
  const session = useSession();
  const lastResponse = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  const received = useRef(onReceived);

  useEffect(() => {
    received.current = onReceived;
  });

  // Une notification arrive pendant que l'app est ouverte : on rafraîchit la cloche et les soirées.
  useEffect(() => {
    if (session.status !== 'signedIn') return;
    const sub = Notifications.addNotificationReceivedListener(() => received.current());
    return () => sub.remove();
  }, [session.status]);

  useEffect(() => {
    if (session.status === 'signedIn') registerForPush({ ask: false });
  }, [session.status, session.token]);

  useEffect(() => {
    // On attend que la navigation soit affichée (ouverture de l'app depuis une notification).
    if (!ready || !lastResponse || session.status !== 'signedIn') return;
    const id = lastResponse.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const href = lastResponse.notification.request.content.data?.href;
    if (typeof href === 'string' && href.startsWith('/')) router.push(href as Href);
  }, [ready, lastResponse, session.status, router]);
}
