/**
 * Données de l'app, chargées depuis l'API et gardées en cache en mémoire.
 * Les écrans lisent avec les hooks use…, et écrivent avec les fonctions async.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { ApiError, request } from '@/api/client';
import { getItem, setItem } from '@/api/storage';
import type { PosterColor } from '@/theme';
import { authToken, useSession } from './session';
import type { Invitation, Party, PartyKind, Rsvp } from './types';

interface Resource<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

interface State {
  parties: Resource<Party[]>;
  details: Record<string, Resource<Party>>;
  invitations: Record<string, Resource<Invitation>>;
}

const empty = { data: null, loading: false, error: null };

let state: State = { parties: empty, details: {}, invitations: {} };
const listeners = new Set<() => void>();

function set(fn: (s: State) => State) {
  state = fn(state);
  listeners.forEach((l) => l());
}

function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => select(state),
    () => select(state),
  );
}

function message(e: unknown) {
  return e instanceof Error ? e.message : 'Une erreur est survenue.';
}

/** Met une soirée à jour partout où elle apparaît (liste et détail). */
function putParty(party: Party) {
  set((s) => ({
    ...s,
    details: { ...s.details, [party.id]: { data: party, loading: false, error: null } },
    parties: s.parties.data
      ? {
          ...s.parties,
          data: s.parties.data.some((p) => p.id === party.id)
            ? s.parties.data.map((p) => (p.id === party.id ? party : p))
            : [party, ...s.parties.data],
        }
      : s.parties,
  }));
}

/* ---------------------------------------------------------------- Organisateur */

export async function loadParties() {
  set((s) => ({ ...s, parties: { ...s.parties, loading: true, error: null } }));
  try {
    const data = await request<Party[]>('/parties', { token: authToken() });
    set((s) => ({ ...s, parties: { data, loading: false, error: null } }));
  } catch (e) {
    set((s) => ({ ...s, parties: { ...s.parties, loading: false, error: message(e) } }));
  }
}

/** Mes soirées (organisées ou auxquelles j'ai répondu). */
export function useParties() {
  const session = useSession();
  const parties = useStore((s) => s.parties);
  const signedIn = session.status === 'signedIn';

  useEffect(() => {
    if (signedIn) loadParties();
  }, [signedIn, session.token]);

  return { ...parties, reload: loadParties };
}

export async function loadParty(id: string) {
  set((s) => ({ ...s, details: { ...s.details, [id]: { ...(s.details[id] ?? empty), loading: true, error: null } } }));
  try {
    putParty(await request<Party>(`/parties/${id}`, { token: authToken() }));
  } catch (e) {
    set((s) => ({ ...s, details: { ...s.details, [id]: { ...(s.details[id] ?? empty), loading: false, error: message(e) } } }));
  }
}

/** Le détail d'une de mes soirées. Affiche la version en liste pendant le chargement. */
export function useParty(id: string | undefined) {
  const session = useSession();
  const detail = useStore((s) => (id ? s.details[id] : undefined));
  const fromList = useStore((s) => s.parties.data?.find((p) => p.id === id));
  const signedIn = session.status === 'signedIn';

  useEffect(() => {
    if (id && signedIn) loadParty(id);
  }, [id, signedIn]);

  return {
    data: detail?.data ?? fromList ?? null,
    loading: detail?.loading ?? true,
    error: detail?.error ?? null,
    reload: useCallback(() => (id ? loadParty(id) : Promise.resolve()), [id]),
  };
}

export interface NewParty {
  title: string;
  color: PosterColor;
  kind: PartyKind;
  /** Une date = date fixe ; plusieurs = sondage. ISO 8601. */
  dates: string[];
  poll: boolean;
  where: string;
  bringEnabled: boolean;
  kittyEnabled: boolean;
}

export async function createParty(input: NewParty): Promise<Party> {
  const party = await request<Party>('/parties', {
    method: 'POST',
    token: authToken(),
    body: {
      title: input.title.trim(),
      color: input.color,
      kind: input.kind,
      poll: input.poll,
      dates: input.dates,
      place: input.where.trim() || null,
      bringEnabled: input.bringEnabled,
      kittyEnabled: input.kittyEnabled,
    },
  });
  putParty(party);
  return party;
}

/** Choisir la date d'un sondage : la soirée passe en date fixe. */
export async function fixDate(partyId: string, at: string) {
  putParty(await request<Party>(`/parties/${partyId}`, { method: 'PATCH', token: authToken(), body: { startsAt: at } }));
}

/** Ce que l'organisateur peut modifier ; seuls les champs fournis sont envoyés. */
export interface PartyPatch {
  title?: string;
  color?: PosterColor;
  startsAt?: string;
  place?: string | null;
  city?: string;
  address?: string | null;
  description?: string | null;
  bringEnabled?: boolean;
  kittyEnabled?: boolean;
  kittyUrl?: string | null;
}

export async function updateParty(partyId: string, patch: PartyPatch): Promise<Party> {
  const party = await request<Party>(`/parties/${partyId}`, { method: 'PATCH', token: authToken(), body: patch });
  putParty(party);
  return party;
}

/** « Envoyer un message à tous » : affiché sur la page d'invitation. */
export async function sendPartyMessage(partyId: string, body: string) {
  putParty(
    await request<Party>(`/parties/${partyId}/messages`, { method: 'POST', token: authToken(), body: { body: body.trim() } }),
  );
}

export async function deletePartyMessage(partyId: string, messageId: string) {
  putParty(await request<Party>(`/parties/${partyId}/messages/${messageId}`, { method: 'DELETE', token: authToken() }));
}

/** Supprime la soirée : son lien d'invitation ne marche plus. */
export async function deleteParty(partyId: string) {
  await request(`/parties/${partyId}`, { method: 'DELETE', token: authToken() });
  set((s) => {
    const { [partyId]: _removed, ...details } = s.details;
    return {
      ...s,
      details,
      parties: s.parties.data ? { ...s.parties, data: s.parties.data.filter((p) => p.id !== partyId) } : s.parties,
    };
  });
}

/* ---------------------------------------------------------------- Invité (lien public) */

const guestTokenKey = (code: string) => `viens.guest.${code}`;

async function loadInvitation(code: string) {
  set((s) => ({
    ...s,
    invitations: { ...s.invitations, [code]: { ...(s.invitations[code] ?? empty), loading: true, error: null } },
  }));
  try {
    const guestToken = await getItem(guestTokenKey(code)).catch(() => null);
    const data = await request<Invitation>(`/invitations/${code}`, { token: authToken(), guestToken });
    set((s) => ({ ...s, invitations: { ...s.invitations, [code]: { data, loading: false, error: null } } }));
  } catch (e) {
    const error = e instanceof ApiError && e.status === 404 ? 'not_found' : message(e);
    set((s) => ({
      ...s,
      invitations: { ...s.invitations, [code]: { ...(s.invitations[code] ?? empty), loading: false, error } },
    }));
  }
}

/** Une invitation ouverte depuis son lien. error vaut 'not_found' si le code n'existe pas. */
export function useInvitation(code: string | undefined) {
  const resource = useStore((s) => (code ? s.invitations[code] : undefined));
  const session = useSession();
  const ready = session.status !== 'loading';

  useEffect(() => {
    if (code && ready) loadInvitation(code);
  }, [code, ready]);

  return {
    data: resource?.data ?? null,
    loading: resource?.loading ?? true,
    error: resource?.error ?? null,
    reload: useCallback(() => (code ? loadInvitation(code) : Promise.resolve()), [code]),
  };
}

async function sendAsGuest(code: string, path: 'response' | 'votes', body: object) {
  const guestToken = await getItem(guestTokenKey(code)).catch(() => null);
  const res = await request<{ guestToken: string | null; invitation: Invitation }>(`/invitations/${code}/${path}`, {
    method: 'POST',
    token: authToken(),
    guestToken,
    body,
  });
  if (res.guestToken) await setItem(guestTokenKey(code), res.guestToken);
  set((s) => ({ ...s, invitations: { ...s.invitations, [code]: { data: res.invitation, loading: false, error: null } } }));
  // Si je suis connecté, la soirée rejoint « Mes soirées ».
  if (authToken()) loadParties();
  return res.invitation;
}

/** Réponse d'un invité, sans compte. Peut être renvoyée pour changer d'avis. */
export function respond(code: string, input: { name: string; rsvp: Rsvp; itemId?: string }) {
  return sendAsGuest(code, 'response', {
    name: input.name.trim(),
    rsvp: input.rsvp,
    itemId: input.rsvp === 'yes' && input.itemId ? Number(input.itemId) : null,
  });
}

/** Dispos d'un invité au sondage de dates. */
export function voteDates(code: string, input: { name: string; optionIds: string[] }) {
  return sendAsGuest(code, 'votes', { name: input.name.trim(), optionIds: input.optionIds.map(Number) });
}

/** Vide le cache (déconnexion). */
export function resetStore() {
  set(() => ({ parties: empty, details: {}, invitations: {} }));
}
