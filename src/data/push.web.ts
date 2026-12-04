/**
 * Version web de push.ts : pas de notifications push dans le navigateur.
 * Même interface, sans importer expo-notifications (ses fonctions natives plantent sur le web).
 */
import type { PushStatus } from './push';

export type { PushStatus };

export function usePushStatus(): PushStatus {
  return 'unsupported';
}

export async function registerForPush(_options: { ask: boolean }): Promise<PushStatus> {
  return 'unsupported';
}

export async function unregisterPush() {}

export async function openNotificationSettings() {}

export function clearBadge() {}

export function usePushNotifications(_ready: boolean, _onReceived: () => void) {}
