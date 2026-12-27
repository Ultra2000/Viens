/**
 * Session de l'organisateur : son jeton d'accès et son profil.
 * Les invités n'en ont pas besoin sur le web (ils passent par le lien public) ;
 * dans l'app, leur première réponse leur crée un compte.
 */
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { ApiError, request } from '@/api/client';
import { deleteItem, getItem, setItem } from '@/api/storage';
import { isTestToken } from './testAccounts';
import type { Currency, User } from './types';

const TOKEN_KEY = 'viens.auth_token';

/** Dans l'app, un invité qui répond a un compte (notifications, « Mes soirées »). Jamais sur le web. */
export const GUEST_ACCOUNTS = Platform.OS !== 'web';

export type SessionState =
  | { status: 'loading'; user: null; token: null }
  | { status: 'signedOut'; user: null; token: null }
  | { status: 'signedIn'; user: User; token: string };

let state: SessionState = { status: 'loading', user: null, token: null };
const listeners = new Set<() => void>();

function set(next: SessionState) {
  state = next;
  listeners.forEach((l) => l());
}

export function useSession() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Le jeton courant, pour les appels d'API. */
export function authToken() {
  return state.token;
}

let started = false;

/** Relit le jeton enregistré au démarrage de l'app. */
export async function restoreSession() {
  if (started) return;
  started = true;
  const token = await getItem(TOKEN_KEY).catch(() => null);
  if (!token) return set({ status: 'signedOut', user: null, token: null });
  try {
    const user = await request<User>('/me', { token });
    set({ status: 'signedIn', user, token });
  } catch (e) {
    // Jeton révoqué ou compte supprimé : on repart de zéro. Hors ligne : on garde le jeton.
    if (e instanceof ApiError && e.status === 401) {
      await deleteItem(TOKEN_KEY);
      set({ status: 'signedOut', user: null, token: null });
    } else {
      set({ status: 'signedIn', user: { id: 0, name: '', initials: '', email: null, hasEmail: false, currency: null }, token });
    }
  }
}

/** Démarrage hors ligne : le profil est vide. On le relit dès que le serveur répond. */
export async function refreshProfile() {
  if (state.status !== 'signedIn' || state.user.id !== 0) return;
  const token = state.token;
  const user = await request<User>('/me', { token }).catch(() => null);
  if (user && state.token === token) set({ status: 'signedIn', user, token });
}

async function signIn(token: string, user: User) {
  await setItem(TOKEN_KEY, token);
  set({ status: 'signedIn', user, token });
}

/** Premier lancement : un compte rattaché à ce téléphone, avec juste un prénom. */
export async function signUpWithName(name: string) {
  const res = await request<{ token: string; user: User }>('/auth/device', { method: 'POST', body: { name } });
  await signIn(res.token, res.user);
}

/**
 * Rattache ma réponse à mon compte, ou en crée un avec le prénom que j'ai donné si je n'en ai pas.
 * Sans effet visible en cas d'échec : la réponse, elle, est déjà enregistrée.
 */
export async function linkGuestAnswer(code: string, guestToken: string) {
  if (!GUEST_ACCOUNTS || state.status === 'loading') return;
  try {
    const res = await request<{ token: string | null; user: User }>(`/invitations/${code}/account`, {
      method: 'POST',
      token: state.token,
      guestToken,
    });
    if (res.token) await signIn(res.token, res.user);
  } catch (e) {
    // 409 : réponse déjà rattachée, ou ce compte participe déjà. Le reste : on réessaiera à la prochaine réponse.
    if (__DEV__ && !(e instanceof ApiError && e.status === 409)) console.warn('Réponse non rattachée à un compte :', e);
  }
}

/** Envoie par e-mail un code de connexion (avec un lien, si on n'est pas déjà connecté). */
export async function sendMagicLink(email: string) {
  await request('/auth/magic-link', { method: 'POST', body: { email }, token: state.token });
}

/** Ouvre la session à partir du lien reçu par e-mail. */
export async function verifyMagicLink(token: string) {
  const res = await request<{ token: string; user: User }>('/auth/magic-link/verify', {
    method: 'POST',
    body: { token },
  });
  await signIn(res.token, res.user);
}

/** Ouvre la session avec le code reçu par e-mail, sur l'appareil qui l'a demandé : ses soirées suivent. */
export async function verifyEmailCode(email: string, code: string) {
  const res = await request<{ token: string; user: User }>('/auth/magic-link/code', {
    method: 'POST',
    body: { email, code },
    token: state.token,
  });
  await signIn(res.token, res.user);
  return res.user;
}

/** Dev uniquement : ouvre la session d'un compte de test (voir testAccounts.ts). */
export async function signInWithTestToken(token: string) {
  const user = await request<User>('/me', { token });
  await signIn(token, user);
}

export async function updateName(name: string) {
  const user = await request<User>('/me', { method: 'PATCH', body: { name }, token: state.token });
  if (state.status === 'signedIn') set({ ...state, user });
}

/** La devise proposée pour mes prochaines cagnottes, tirages et listes. */
export async function updateCurrency(currency: Currency) {
  const user = await request<User>('/me', { method: 'PATCH', body: { currency }, token: state.token });
  if (state.status === 'signedIn') set({ ...state, user });
}

/** Supprime le compte pour de bon sur le serveur, puis oublie la session sur ce téléphone. */
export async function deleteAccount() {
  await request('/me', { method: 'DELETE', token: state.token });
  await deleteItem(TOKEN_KEY);
  set({ status: 'signedOut', user: null, token: null });
}

export async function signOut() {
  if (!isTestToken(state.token)) {
    await request('/auth/logout', { method: 'POST', token: state.token }).catch(() => undefined);
  }
  await deleteItem(TOKEN_KEY);
  set({ status: 'signedOut', user: null, token: null });
}
