/**
 * Données de l'app, chargées depuis l'API et gardées en cache en mémoire.
 * Les écrans lisent avec les hooks use…, et écrivent avec les fonctions async.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';
import { ApiError, request, SIGNED_OUT } from '@/api/client';
import { newDeviceToken } from '@/api/deviceToken';
import { deleteItem, getItem, setItem } from '@/api/storage';
import type { PosterColor } from '@/theme';
import { authToken, linkGuestAnswer, refreshProfile, useSession } from './session';
import { clearBadge } from './push';
import type {
  ActivityFeed,
  Currency,
  GiftDraw,
  GiftExchange,
  GiftTheme,
  Invitation,
  Party,
  PartyKind,
  PayInfo,
  Pot,
  PotOccasion,
  PotView,
  Rsvp,
  WishItem,
  Wishlist,
  WishlistOccasion,
  WishlistView,
} from './types';

interface Resource<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

interface State {
  parties: Resource<Party[]>;
  details: Record<string, Resource<Party>>;
  invitations: Record<string, Resource<Invitation>>;
  /** Mes tirages de cadeaux (organisateur). */
  gifts: Resource<GiftExchange[]>;
  giftDetails: Record<string, Resource<GiftExchange>>;
  /** Tirages ouverts depuis leur lien de groupe, par code. */
  draws: Record<string, Resource<GiftDraw>>;
  wishlists: Resource<Wishlist[]>;
  wishlistDetails: Record<string, Resource<Wishlist>>;
  wishlistViews: Record<string, Resource<WishlistView>>;
  /** Mes cadeaux communs sans soirée (organisateur). */
  pots: Resource<Pot[]>;
  potDetails: Record<string, Resource<Pot>>;
  /** Cadeaux communs ouverts depuis leur lien, par code. */
  potViews: Record<string, Resource<PotView>>;
  /** Mon fil d'activité (organisateur). */
  activity: Resource<ActivityFeed>;
}

const empty = { data: null, loading: false, error: null };

const initialState: State = {
  parties: empty,
  details: {},
  invitations: {},
  gifts: empty,
  giftDetails: {},
  draws: {},
  wishlists: empty,
  wishlistDetails: {},
  wishlistViews: {},
  pots: empty,
  potDetails: {},
  potViews: {},
  activity: empty,
};

let state: State = initialState;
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
export function putParty(party: Party) {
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

export async function loadParties(quiet = false) {
  set((s) => ({ ...s, parties: { ...s.parties, loading: !quiet, error: null } }));
  try {
    const data = await request<Party[]>('/parties', { token: authToken() });
    set((s) => ({ ...s, parties: { data, loading: false, error: null } }));
    refreshProfile();
  } catch (e) {
    set((s) => ({ ...s, parties: { ...s.parties, loading: false, error: message(e) } }));
  }
}

/** Mes soirées (organisées ou auxquelles j'ai répondu). */
export function useParties() {
  const session = useSession();
  const parties = useStore((s) => s.parties);
  const token = session.token;

  useFocusEffect(useCallback(() => {
    if (token) loadParties(!!state.parties.data);
  }, [token]));

  return { ...parties, reload: useCallback(() => loadParties(), []) };
}

export async function loadParty(id: string, quiet = false) {
  set((s) => ({ ...s, details: { ...s.details, [id]: { ...(s.details[id] ?? empty), loading: !quiet, error: null } } }));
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
  const signedOut = session.status === 'signedOut';

  useFocusEffect(useCallback(() => {
    if (id && signedIn) loadParty(id, !!state.details[id]?.data);
  }, [id, signedIn]));

  return {
    data: detail?.data ?? fromList ?? null,
    loading: signedOut ? false : (detail?.loading ?? true),
    error: signedOut ? SIGNED_OUT : (detail?.error ?? null),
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
  /** Repris d'une ancienne soirée (« Même lieu »). */
  city?: string;
  address?: string | null;
  /** Valider chaque réponse avant de montrer l'adresse. */
  addressApproval?: boolean;
  bringEnabled: boolean;
  kittyEnabled: boolean;
  kittyUrl?: string | null;
  kittyPhone?: string | null;
  kittyNetwork?: string | null;
  /** Personnes en plus acceptées par invité. */
  maxPlusOnes?: number;
  /** Nouvelle soirée à partir d'une ancienne. */
  fromPartyId?: string;
  /** Reprendre la liste « qui ramène quoi » de l'ancienne soirée. */
  copyItems?: boolean;
  /** Reprendre la photo de son affiche. */
  copyCover?: boolean;
  /** La photo reprise, déplacée : la partie à montrer, en %. */
  coverX?: number;
  coverY?: number;
  /** Prévenir par notification ceux qui sont venus, ou tous les anciens invités. */
  reinvite?: 'came' | 'all';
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
      city: input.city || null,
      address: input.address || null,
      addressApproval: input.addressApproval ?? false,
      bringEnabled: input.bringEnabled,
      kittyEnabled: input.kittyEnabled,
      kittyUrl: input.kittyUrl ?? null,
      kittyPhone: input.kittyPhone ?? null,
      kittyNetwork: input.kittyNetwork ?? null,
      maxPlusOnes: input.maxPlusOnes ?? 0,
      fromPartyId: input.fromPartyId ?? null,
      copyItems: input.copyItems ?? false,
      copyCover: input.copyCover ?? false,
      coverX: input.coverX,
      coverY: input.coverY,
      reinvite: input.reinvite ?? null,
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
  /** Déplacer la photo de l'affiche : la partie à montrer, en %. */
  coverX?: number;
  coverY?: number;
  startsAt?: string;
  place?: string | null;
  city?: string;
  address?: string | null;
  addressApproval?: boolean;
  description?: string | null;
  bringEnabled?: boolean;
  kittyEnabled?: boolean;
  kittyUrl?: string | null;
  kittyPhone?: string | null;
  kittyNetwork?: string | null;
  maxPlusOnes?: number;
}

export async function updateParty(partyId: string, patch: PartyPatch): Promise<Party> {
  const party = await request<Party>(`/parties/${partyId}`, { method: 'PATCH', token: authToken(), body: patch });
  putParty(party);
  return party;
}

/** Valider (ou retirer) la réponse d'un invité : il voit alors l'adresse, et la reçoit par e-mail s'il en a laissé un. */
export async function approveGuest(partyId: string, guestId: string, approved: boolean) {
  putParty(
    await request<Party>(`/parties/${partyId}/guests/${guestId}/approval`, {
      method: approved ? 'POST' : 'DELETE',
      token: authToken(),
    }),
  );
}

/** Retirer un invité ; block : il ne peut plus ouvrir la soirée, ses messages et photos partent aussi. */
export async function removeGuest(partyId: string, guestId: string, block: boolean) {
  putParty(await request<Party>(`/parties/${partyId}/guests/${guestId}${block ? '?block=1' : ''}`, { method: 'DELETE', token: authToken() }));
}

export async function unblockGuest(partyId: string, blockId: string) {
  putParty(await request<Party>(`/parties/${partyId}/blocks/${blockId}`, { method: 'DELETE', token: authToken() }));
}

export interface ReminderResult {
  /** Prévenus à l'instant sur leur compte. */
  sent: string[];
  /** Déjà relancés il y a moins d'une heure. */
  recent: string[];
  withoutAccount: string[];
}

/** Relancer les invités qui ont un compte : les « peut-être » (answer), ou ceux qui ne ramènent encore rien (bring). */
export function remindGuests(partyId: string, about: 'answer' | 'bring') {
  return request<ReminderResult>(`/parties/${partyId}/reminders`, { method: 'POST', token: authToken(), body: { about } });
}

/** Relancer ceux qui n'ont pas encore découvert leur tirage. */
export function remindDraw(exchangeId: string) {
  return request<ReminderResult>(`/gift-exchanges/${exchangeId}/reminders`, { method: 'POST', token: authToken() });
}

/** « Envoyer un message à tous » : affiché sur la page d'invitation. */
/** audience « came » : un remerciement, notifié seulement à ceux qui sont venus. */
export async function sendPartyMessage(partyId: string, body: string, audience: 'all' | 'came' = 'all') {
  putParty(
    await request<Party>(`/parties/${partyId}/messages`, {
      method: 'POST',
      token: authToken(),
      body: { body: body.trim(), audience },
    }),
  );
}

export async function deletePartyMessage(partyId: string, messageId: string) {
  putParty(await request<Party>(`/parties/${partyId}/messages/${messageId}`, { method: 'DELETE', token: authToken() }));
}

/** « Qui ramène quoi » : l'organisateur ajoute ce qu'il faut, avec la quantité. */
export async function addBringItem(partyId: string, label: string, quantity: number) {
  putParty(
    await request<Party>(`/parties/${partyId}/items`, {
      method: 'POST',
      token: authToken(),
      body: { label: label.trim(), quantity },
    }),
  );
}

export async function updateBringItem(partyId: string, itemId: string, patch: { label?: string; quantity?: number }) {
  putParty(await request<Party>(`/parties/${partyId}/items/${itemId}`, { method: 'PATCH', token: authToken(), body: patch }));
}

export async function deleteBringItem(partyId: string, itemId: string) {
  putParty(await request<Party>(`/parties/${partyId}/items/${itemId}`, { method: 'DELETE', token: authToken() }));
}

/** Réglages du cadeau commun ; seuls les champs fournis sont envoyés. */
export interface GiftPatch extends Partial<PayInfo> {
  enabled?: boolean;
  for?: string | null;
  goal?: number | null;
  currency?: Currency;
  surprise?: boolean;
  chosenIdeaId?: number | null;
}

export async function updatePartyGift(partyId: string, patch: GiftPatch) {
  putParty(await request<Party>(`/parties/${partyId}/gift`, { method: 'PATCH', token: authToken(), body: patch }));
}

export async function addGiftIdea(partyId: string, label: string) {
  putParty(
    await request<Party>(`/parties/${partyId}/gift/ideas`, { method: 'POST', token: authToken(), body: { label: label.trim() } }),
  );
}

export async function deleteGiftIdea(partyId: string, ideaId: string) {
  putParty(await request<Party>(`/parties/${partyId}/gift/ideas/${ideaId}`, { method: 'DELETE', token: authToken() }));
}

/** Supprime la soirée : son lien d'invitation ne marche plus. */
/**
 * Supprime la soirée. Si elle est à venir, le serveur prévient ceux qui ont un compte ou ont laissé leur e-mail ;
 * toTell : les prénoms de ceux qu'il ne peut pas joindre.
 */
export async function deleteParty(partyId: string) {
  const result = await request<{ told: number; toTell: string[] }>(`/parties/${partyId}`, { method: 'DELETE', token: authToken() });
  set((s) => {
    const { [partyId]: _removed, ...details } = s.details;
    return {
      ...s,
      details,
      parties: s.parties.data ? { ...s.parties, data: s.parties.data.filter((p) => p.id !== partyId) } : s.parties,
    };
  });
  return result;
}

/** Un nouveau code court : l'ancien ne marche plus. Sert aussi à le remettre en service. */
export async function regeneratePartyCode(partyId: string) {
  putParty(await request<Party>(`/parties/${partyId}/code`, { method: 'POST', token: authToken() }));
}

/** Couper le code court : on ne rejoint plus la soirée qu'avec le lien. */
export async function disablePartyCode(partyId: string) {
  putParty(await request<Party>(`/parties/${partyId}/code`, { method: 'DELETE', token: authToken() }));
}

/* ---------------------------------------------------------------- Invité (lien public) */

const guestTokenKey = (code: string) => `viens.guest.${code}`;
/** Jeton d'une première réponse partie sans confirmation du serveur (réseau coupé) : la suivante le reprend. */
const pendingTokenKey = (code: string) => `viens.guestpending.${code}`;
/** Clé du lien des complices : gardée une fois reçue, pour revoir le cadeau sans le lien. */
const giftKeyKey = (code: string) => `viens.giftkey.${code}`;

/** Longueur du code court d'une soirée (api : Party::uniqueCode). Le lien, lui, est bien plus long. */
export const SHORT_CODE_LENGTH = 5;

export const isShortCode = (code: string) => code.length <= SHORT_CODE_LENGTH;

/**
 * Code court → identifiant du lien d'invitation. La recherche est très limitée côté serveur
 * (quelques échecs, puis une attente qui s'allonge). Renvoie null si le code n'existe pas.
 * Ce que l'appareil avait gardé sous l'ancien lien court (jeton d'invité, clé des complices) suit.
 */
export async function resolvePartyCode(code: string): Promise<string | null> {
  try {
    const res = await request<{ code: string }>('/party-codes', { method: 'POST', body: { code } });
    await Promise.all(
      [guestTokenKey, giftKeyKey].map(async (key) => {
        const value = await getItem(key(code)).catch(() => null);
        if (value && !(await getItem(key(res.code)).catch(() => null))) await setItem(key(res.code), value).catch(() => undefined);
      }),
    );
    return res.code;
  } catch (e) {
    if (e instanceof ApiError && e.status === 422) return null;
    throw new Error(message(e));
  }
}

/** En-têtes pour le lien public : compte, jeton d'invité, clé des complices. */
export async function guestHeaders(code: string) {
  const [guestToken, giftKey] = await Promise.all([
    getItem(guestTokenKey(code)).catch(() => null),
    getItem(giftKeyKey(code)).catch(() => null),
  ]);
  return { token: authToken(), guestToken, giftKey };
}

async function loadInvitation(code: string, giftKey?: string, guestToken?: string, quiet = false) {
  // Réponse donnée sur le web, reprise dans l'app. Celle déjà connue de cet appareil passe avant.
  const imported = !!guestToken && !(await getItem(guestTokenKey(code)).catch(() => null));
  if (imported) {
    await setItem(guestTokenKey(code), guestToken).catch(() => undefined);
  }
  if (giftKey) await setItem(giftKeyKey(code), giftKey).catch(() => undefined);
  set((s) => ({
    ...s,
    invitations: { ...s.invitations, [code]: { ...(s.invitations[code] ?? empty), loading: !quiet, error: null } },
  }));
  try {
    const data = await request<Invitation>(`/invitations/${code}`, await guestHeaders(code));
    set((s) => ({ ...s, invitations: { ...s.invitations, [code]: { data, loading: false, error: null } } }));
    if (imported && data.me && data.me.rsvp !== 'no' && !data.isHost) {
      await linkGuestAnswer(code, guestToken);
      if (authToken()) loadParties();
    }
  } catch (e) {
    const error = e instanceof ApiError && e.status === 404 ? 'not_found' : message(e);
    // Annulée, ou plus ouverte à cette personne : on ne laisse pas l'ancienne invitation à l'écran.
    const gone = e instanceof ApiError && (e.status === 404 || e.status === 403);
    set((s) => ({
      ...s,
      invitations: { ...s.invitations, [code]: { ...((!gone && s.invitations[code]) || empty), loading: false, error } },
    }));
  }
}

/**
 * Cherche une soirée à partir du code tapé à la main. Renvoie null si le code n'existe pas.
 * L'invitation trouvée est gardée (sous l'identifiant de son lien) : l'ouvrir ensuite ne la recharge pas à vide.
 */
export async function findInvitation(shortCode: string): Promise<Invitation | null> {
  const code = await resolvePartyCode(shortCode);
  if (!code) return null;
  try {
    const data = await request<Invitation>(`/invitations/${code}`, await guestHeaders(code));
    set((s) => ({ ...s, invitations: { ...s.invitations, [code]: { data, loading: false, error: null } } }));
    return data;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw new Error(message(e));
  }
}

/**
 * Une invitation ouverte depuis son lien. error vaut 'not_found' si le code n'existe pas.
 * giftKey : la clé du lien des complices (?k=…), qui montre le cadeau commun.
 */
export function useInvitation(code: string | undefined, giftKey?: string, guestToken?: string) {
  const resource = useStore((s) => (code ? s.invitations[code] : undefined));
  const session = useSession();
  const ready = session.status !== 'loading';

  useFocusEffect(useCallback(() => {
    if (code && ready) loadInvitation(code, giftKey, guestToken, !!state.invitations[code]?.data);
  }, [code, ready, giftKey, guestToken]));

  return {
    data: resource?.data ?? null,
    loading: resource?.loading ?? true,
    error: resource?.error ?? null,
    reload: useCallback(() => (code ? loadInvitation(code) : Promise.resolve()), [code]),
  };
}

/** Le jeton gardé sous cette clé, ou un nouveau, enregistré avant l'envoi. */
async function readOrCreateToken(key: string) {
  const known = await getItem(key).catch(() => null);
  if (known) return known;
  const token = newDeviceToken();
  await setItem(key, token).catch(() => undefined);
  return token;
}

async function sendAsGuest(code: string, path: 'response' | 'votes', body: object) {
  const headers = await guestHeaders(code);
  let pending: string | null = null;
  if (!headers.guestToken) {
    pending = await readOrCreateToken(pendingTokenKey(code));
    headers.guestToken = pending;
  }
  const res = await request<{ guestToken: string | null; invitation: Invitation }>(`/invitations/${code}/${path}`, {
    method: 'POST',
    ...headers,
    body,
  });
  if (res.guestToken ?? pending) await setItem(guestTokenKey(code), (res.guestToken ?? pending)!);
  if (pending) await deleteItem(pendingTokenKey(code)).catch(() => undefined);
  // Une nouvelle réponse donnée connecté est déjà rattachée au compte par le serveur.
  const guestToken = res.guestToken ?? (await getItem(guestTokenKey(code)).catch(() => null));
  const linked = !!authToken() && !!res.guestToken;
  if (guestToken && !linked && res.invitation.me?.rsvp !== 'no' && !res.invitation.isHost) await linkGuestAnswer(code, guestToken);
  set((s) => ({ ...s, invitations: { ...s.invitations, [code]: { data: res.invitation, loading: false, error: null } } }));
  // Si je suis connecté, la soirée rejoint « Mes soirées ».
  if (authToken()) loadParties();
  return res.invitation;
}

/** Une ligne de ce que je ramène : une ligne existante, ou ma propre proposition. */
export type BringChoice = { itemId: string; quantity: number } | { label: string; quantity: number };

/** Réponse d'un invité. Peut être renvoyée pour changer d'avis. Remplace tout ce qu'il ramène. */
export function respond(
  code: string,
  input: { name: string; rsvp: Rsvp; bring?: BringChoice[]; plusOnes?: number; plusOneNames?: string[]; email?: string },
) {
  const coming = input.rsvp === 'yes';
  const bring = coming ? (input.bring ?? []).filter((b) => b.quantity > 0) : [];
  const plusOnes = coming ? (input.plusOnes ?? 0) : 0;
  return sendAsGuest(code, 'response', {
    name: input.name.trim(),
    rsvp: input.rsvp,
    plusOnes,
    plusOneNames: (input.plusOneNames ?? []).slice(0, plusOnes).map((n) => n.trim()),
    ...(input.email !== undefined ? { email: input.email.trim() || null } : {}),
    bring: bring.map((b) =>
      'itemId' in b ? { itemId: Number(b.itemId), quantity: b.quantity } : { label: b.label.trim(), quantity: b.quantity },
    ),
  });
}

/** Cadeau commun : voter pour une idée et/ou déclarer ma participation (0 = je ne participe plus). */
export async function contributeGift(code: string, body: { ideaId?: string | null; amount?: number | null }) {
  const invitation = await request<Invitation>(`/invitations/${code}/gift`, {
    method: 'POST',
    ...(await guestHeaders(code)),
    body: {
      ...(body.ideaId !== undefined ? { ideaId: body.ideaId === null ? null : Number(body.ideaId) } : {}),
      ...(body.amount !== undefined ? { amount: body.amount } : {}),
    },
  });
  set((s) => ({ ...s, invitations: { ...s.invitations, [code]: { data: invitation, loading: false, error: null } } }));
  return invitation;
}

/** Dispos d'un invité au sondage de dates. */
export function voteDates(code: string, input: { name: string; optionIds: string[] }) {
  return sendAsGuest(code, 'votes', { name: input.name.trim(), optionIds: input.optionIds.map(Number) });
}

/* ---------------------------------------------------------------- Tirage de cadeaux (organisateur) */

function putGift(gift: GiftExchange) {
  set((s) => ({
    ...s,
    giftDetails: { ...s.giftDetails, [gift.id]: { data: gift, loading: false, error: null } },
    gifts: s.gifts.data
      ? {
          ...s.gifts,
          data: s.gifts.data.some((g) => g.id === gift.id)
            ? s.gifts.data.map((g) => (g.id === gift.id ? gift : g))
            : [gift, ...s.gifts.data],
        }
      : s.gifts,
  }));
}

export async function loadGiftExchanges(quiet = false) {
  set((s) => ({ ...s, gifts: { ...s.gifts, loading: !quiet, error: null } }));
  try {
    const data = await request<GiftExchange[]>('/gift-exchanges', { token: authToken() });
    set((s) => ({ ...s, gifts: { data, loading: false, error: null } }));
  } catch (e) {
    set((s) => ({ ...s, gifts: { ...s.gifts, loading: false, error: message(e) } }));
  }
}

/** Les tirages de cadeaux que j'organise. */
export function useGiftExchanges() {
  const session = useSession();
  const gifts = useStore((s) => s.gifts);
  const token = session.token;

  useFocusEffect(useCallback(() => {
    if (token) loadGiftExchanges(!!state.gifts.data);
  }, [token]));

  return { ...gifts, reload: useCallback(() => loadGiftExchanges(), []) };
}

async function loadGiftExchange(id: string, quiet = false) {
  set((s) => ({
    ...s,
    giftDetails: { ...s.giftDetails, [id]: { ...(s.giftDetails[id] ?? empty), loading: !quiet, error: null } },
  }));
  try {
    putGift(await request<GiftExchange>(`/gift-exchanges/${id}`, { token: authToken() }));
  } catch (e) {
    set((s) => ({
      ...s,
      giftDetails: { ...s.giftDetails, [id]: { ...(s.giftDetails[id] ?? empty), loading: false, error: message(e) } },
    }));
  }
}

/** Le suivi d'un de mes tirages. */
export function useGiftExchange(id: string | undefined) {
  const session = useSession();
  const detail = useStore((s) => (id ? s.giftDetails[id] : undefined));
  const fromList = useStore((s) => s.gifts.data?.find((g) => g.id === id));
  const signedIn = session.status === 'signedIn';
  const signedOut = session.status === 'signedOut';

  useFocusEffect(useCallback(() => {
    if (id && signedIn) loadGiftExchange(id, !!state.giftDetails[id]?.data);
  }, [id, signedIn]));

  return {
    data: detail?.data ?? fromList ?? null,
    loading: signedOut ? false : (detail?.loading ?? true),
    error: signedOut ? SIGNED_OUT : (detail?.error ?? null),
    reload: useCallback(() => (id ? loadGiftExchange(id) : Promise.resolve()), [id]),
  };
}

export interface NewGiftExchange {
  title: string;
  theme: GiftTheme;
  budget: number | null;
  currency: Currency;
  /** Une de mes soirées, ou une date libre (ISO 8601), ou rien. */
  partyId: string | null;
  exchangeAt: string | null;
  hostTakesPart: boolean;
  /** Prénoms des autres participants. */
  participants: string[];
  exclusions: [string, string][];
}

/** Crée le tirage et tire au sort tout de suite. */
export async function createGiftExchange(input: NewGiftExchange): Promise<GiftExchange> {
  const gift = await request<GiftExchange>('/gift-exchanges', {
    method: 'POST',
    token: authToken(),
    body: { ...input, title: input.title.trim() },
  });
  putGift(gift);
  return gift;
}

/** L'organisateur libère un prénom pris par erreur : il redevient libre dans la liste. */
export async function releaseDrawParticipant(id: string, participantId: string) {
  putGift(await request<GiftExchange>(`/gift-exchanges/${id}/participants/${participantId}/release`, { method: 'POST', token: authToken() }));
}

export async function deleteGiftExchange(id: string) {
  await request(`/gift-exchanges/${id}`, { method: 'DELETE', token: authToken() });
  set((s) => {
    const { [id]: _removed, ...giftDetails } = s.giftDetails;
    return {
      ...s,
      giftDetails,
      gifts: s.gifts.data ? { ...s.gifts, data: s.gifts.data.filter((g) => g.id !== id) } : s.gifts,
    };
  });
}

/* ---------------------------------------------------------------- Tirage de cadeaux (lien de groupe) */

const giftTokenKey = (code: string) => `viens.gift.${code}`;

function putDraw(code: string, data: GiftDraw) {
  set((s) => ({ ...s, draws: { ...s.draws, [code]: { data, loading: false, error: null } } }));
}

async function drawRequest(code: string, path: '' | '/claim' | '/reveal' | '/wishes', body?: object) {
  const giftToken = await getItem(giftTokenKey(code)).catch(() => null);
  return request<GiftDraw>(`/tirages/${code}${path}`, {
    method: path === '' ? 'GET' : 'POST',
    token: authToken(),
    giftToken,
    body,
  });
}

async function loadDraw(code: string, quiet = false) {
  set((s) => ({ ...s, draws: { ...s.draws, [code]: { ...(s.draws[code] ?? empty), loading: !quiet, error: null } } }));
  try {
    putDraw(code, await drawRequest(code, ''));
  } catch (e) {
    const error = e instanceof ApiError && e.status === 404 ? 'not_found' : message(e);
    set((s) => ({ ...s, draws: { ...s.draws, [code]: { ...(s.draws[code] ?? empty), loading: false, error } } }));
  }
}

/** Un tirage ouvert depuis son lien de groupe. error vaut 'not_found' si le code n'existe pas. */
export function useDraw(code: string | undefined) {
  const resource = useStore((s) => (code ? s.draws[code] : undefined));
  const session = useSession();
  const ready = session.status !== 'loading';

  useFocusEffect(useCallback(() => {
    if (code && ready) loadDraw(code, !!state.draws[code]?.data);
  }, [code, ready]));

  return {
    data: resource?.data ?? null,
    loading: resource?.loading ?? true,
    error: resource?.error ?? null,
    reload: useCallback(() => (code ? loadDraw(code) : Promise.resolve()), [code]),
  };
}

/**
 * « C'est moi » : cet appareil devient celui de ce participant.
 * Par son id (choisi dans la liste), ou par la clé de son lien personnel.
 */
export async function claimDraw(code: string, who: { participantId: string } | { key: string }) {
  const giftToken = await getItem(giftTokenKey(code)).catch(() => null);
  const res = await request<{ participantToken: string; draw: GiftDraw }>(`/tirages/${code}/claim`, {
    method: 'POST',
    token: authToken(),
    giftToken,
    body: 'key' in who ? { key: who.key } : { participantId: Number(who.participantId) },
  });
  await setItem(giftTokenKey(code), res.participantToken);
  putDraw(code, res.draw);
}

/** « Appuie pour ouvrir » : découvre à qui j'offre. */
export async function revealDraw(code: string) {
  putDraw(code, await drawRequest(code, '/reveal', {}));
}

/** Enregistre toute ma liste d'envies. */
export async function saveWishes(code: string, wishes: string[]) {
  putDraw(code, await drawRequest(code, '/wishes', { wishes }));
}

/* ---------------------------------------------------------------- Liste d'envies (personne fêtée) */

function putWishlist(wishlist: Wishlist) {
  set((s) => ({
    ...s,
    wishlistDetails: { ...s.wishlistDetails, [wishlist.id]: { data: wishlist, loading: false, error: null } },
    wishlists: s.wishlists.data
      ? {
          ...s.wishlists,
          data: s.wishlists.data.some((w) => w.id === wishlist.id)
            ? s.wishlists.data.map((w) => (w.id === wishlist.id ? wishlist : w))
            : [wishlist, ...s.wishlists.data],
        }
      : s.wishlists,
  }));
}

export async function loadWishlists(quiet = false) {
  set((s) => ({ ...s, wishlists: { ...s.wishlists, loading: !quiet, error: null } }));
  try {
    const data = await request<Wishlist[]>('/wishlists', { token: authToken() });
    set((s) => ({ ...s, wishlists: { data, loading: false, error: null } }));
  } catch (e) {
    set((s) => ({ ...s, wishlists: { ...s.wishlists, loading: false, error: message(e) } }));
  }
}

/** Mes listes d'envies. */
export function useWishlists() {
  const session = useSession();
  const wishlists = useStore((s) => s.wishlists);
  const token = session.token;

  useFocusEffect(useCallback(() => {
    if (token) loadWishlists(!!state.wishlists.data);
  }, [token]));

  return { ...wishlists, reload: useCallback(() => loadWishlists(), []) };
}

async function loadWishlist(id: string, quiet = false) {
  set((s) => ({
    ...s,
    wishlistDetails: { ...s.wishlistDetails, [id]: { ...(s.wishlistDetails[id] ?? empty), loading: !quiet, error: null } },
  }));
  try {
    putWishlist(await request<Wishlist>(`/wishlists/${id}`, { token: authToken() }));
  } catch (e) {
    set((s) => ({
      ...s,
      wishlistDetails: { ...s.wishlistDetails, [id]: { ...(s.wishlistDetails[id] ?? empty), loading: false, error: message(e) } },
    }));
  }
}

/** Une de mes listes d'envies. */
export function useWishlist(id: string | undefined) {
  const session = useSession();
  const detail = useStore((s) => (id ? s.wishlistDetails[id] : undefined));
  const fromList = useStore((s) => s.wishlists.data?.find((w) => w.id === id));
  const signedIn = session.status === 'signedIn';
  const signedOut = session.status === 'signedOut';

  useFocusEffect(useCallback(() => {
    if (id && signedIn) loadWishlist(id, !!state.wishlistDetails[id]?.data);
  }, [id, signedIn]));

  return {
    data: detail?.data ?? fromList ?? null,
    loading: signedOut ? false : (detail?.loading ?? true),
    error: signedOut ? SIGNED_OUT : (detail?.error ?? null),
    reload: useCallback(() => (id ? loadWishlist(id) : Promise.resolve()), [id]),
  };
}

export type WishItemInput = Pick<WishItem, 'label' | 'url' | 'price'>;

export interface NewWishlist {
  title: string;
  occasion: WishlistOccasion;
  color: PosterColor;
  occasionOn: string | null;
  note: string | null;
  currency: Currency;
  items: WishItemInput[];
}

export async function createWishlist(input: NewWishlist): Promise<Wishlist> {
  const wishlist = await request<Wishlist>('/wishlists', {
    method: 'POST',
    token: authToken(),
    body: { ...input, title: input.title.trim() },
  });
  putWishlist(wishlist);
  return wishlist;
}

export async function updateWishlist(id: string, patch: Partial<Omit<NewWishlist, 'items' | 'currency'>>) {
  putWishlist(await request<Wishlist>(`/wishlists/${id}`, { method: 'PATCH', token: authToken(), body: patch }));
}

export async function addWishItem(id: string, item: WishItemInput) {
  putWishlist(await request<Wishlist>(`/wishlists/${id}/items`, { method: 'POST', token: authToken(), body: item }));
}

export async function updateWishItem(id: string, itemId: string, patch: Partial<WishItemInput>) {
  putWishlist(
    await request<Wishlist>(`/wishlists/${id}/items/${itemId}`, { method: 'PATCH', token: authToken(), body: patch }),
  );
}

export async function deleteWishItem(id: string, itemId: string) {
  putWishlist(await request<Wishlist>(`/wishlists/${id}/items/${itemId}`, { method: 'DELETE', token: authToken() }));
}

export async function deleteWishlist(id: string) {
  await request(`/wishlists/${id}`, { method: 'DELETE', token: authToken() });
  set((s) => {
    const { [id]: _removed, ...wishlistDetails } = s.wishlistDetails;
    return {
      ...s,
      wishlistDetails,
      wishlists: s.wishlists.data ? { ...s.wishlists, data: s.wishlists.data.filter((w) => w.id !== id) } : s.wishlists,
    };
  });
}

/* ---------------------------------------------------------------- Liste d'envies (lien des amis) */

const wishTokenKey = (code: string) => `viens.wish.${code}`;

function putWishlistView(code: string, data: WishlistView) {
  set((s) => ({ ...s, wishlistViews: { ...s.wishlistViews, [code]: { data, loading: false, error: null } } }));
}

async function loadWishlistView(code: string, quiet = false) {
  set((s) => ({
    ...s,
    wishlistViews: { ...s.wishlistViews, [code]: { ...(s.wishlistViews[code] ?? empty), loading: !quiet, error: null } },
  }));
  try {
    const wishToken = await getItem(wishTokenKey(code)).catch(() => null);
    putWishlistView(code, await request<WishlistView>(`/listes/${code}`, { token: authToken(), wishToken }));
  } catch (e) {
    const error = e instanceof ApiError && e.status === 404 ? 'not_found' : message(e);
    set((s) => ({
      ...s,
      wishlistViews: { ...s.wishlistViews, [code]: { ...(s.wishlistViews[code] ?? empty), loading: false, error } },
    }));
  }
}

/** Une liste d'envies ouverte depuis son lien. error vaut 'not_found' si le code n'existe pas. */
export function useWishlistView(code: string | undefined) {
  const resource = useStore((s) => (code ? s.wishlistViews[code] : undefined));
  const session = useSession();
  const ready = session.status !== 'loading';

  useFocusEffect(useCallback(() => {
    if (code && ready) loadWishlistView(code, !!state.wishlistViews[code]?.data);
  }, [code, ready]));

  return {
    data: resource?.data ?? null,
    loading: resource?.loading ?? true,
    error: resource?.error ?? null,
    reload: useCallback(() => (code ? loadWishlistView(code) : Promise.resolve()), [code]),
  };
}

/** « Je l'offre » : le cadeau devient pris pour tout le monde. */
export async function reserveWish(code: string, itemId: string) {
  const wishToken = await readOrCreateToken(wishTokenKey(code));
  const res = await request<{ wishToken: string; wishlist: WishlistView }>(`/listes/${code}/items/${itemId}/reserve`, {
    method: 'POST',
    token: authToken(),
    wishToken,
  });
  await setItem(wishTokenKey(code), res.wishToken);
  putWishlistView(code, res.wishlist);
}

/** « Finalement non » : le cadeau redevient libre. */
export async function releaseWish(code: string, itemId: string) {
  const wishToken = await getItem(wishTokenKey(code)).catch(() => null);
  putWishlistView(
    code,
    await request<WishlistView>(`/listes/${code}/items/${itemId}/reserve`, { method: 'DELETE', token: authToken(), wishToken }),
  );
}

/* ---------------------------------------------------------------- Cadeau commun sans soirée (organisateur) */

function putPot(pot: Pot) {
  set((s) => ({
    ...s,
    potDetails: { ...s.potDetails, [pot.id]: { data: pot, loading: false, error: null } },
    pots: s.pots.data
      ? {
          ...s.pots,
          data: s.pots.data.some((p) => p.id === pot.id) ? s.pots.data.map((p) => (p.id === pot.id ? pot : p)) : [pot, ...s.pots.data],
        }
      : s.pots,
  }));
}

export async function loadPots(quiet = false) {
  set((s) => ({ ...s, pots: { ...s.pots, loading: !quiet, error: null } }));
  try {
    const data = await request<Pot[]>('/pots', { token: authToken() });
    set((s) => ({ ...s, pots: { data, loading: false, error: null } }));
  } catch (e) {
    set((s) => ({ ...s, pots: { ...s.pots, loading: false, error: message(e) } }));
  }
}

/** Mes cadeaux communs sans soirée. */
export function usePots() {
  const signedIn = useSession().status === 'signedIn';
  const pots = useStore((s) => s.pots);

  useFocusEffect(useCallback(() => {
    if (signedIn) loadPots(!!state.pots.data);
  }, [signedIn]));

  return { ...pots, reload: useCallback(() => loadPots(), []) };
}

async function loadPot(id: string, quiet = false) {
  set((s) => ({
    ...s,
    potDetails: { ...s.potDetails, [id]: { ...(s.potDetails[id] ?? empty), loading: !quiet, error: null } },
  }));
  try {
    putPot(await request<Pot>(`/pots/${id}`, { token: authToken() }));
  } catch (e) {
    set((s) => ({
      ...s,
      potDetails: { ...s.potDetails, [id]: { ...(s.potDetails[id] ?? empty), loading: false, error: message(e) } },
    }));
  }
}

export function usePot(id: string | undefined) {
  const session = useSession();
  const signedIn = session.status === 'signedIn';
  const signedOut = session.status === 'signedOut';
  const detail = useStore((s) => (id ? s.potDetails[id] : undefined));
  const fromList = useStore((s) => s.pots.data?.find((p) => p.id === id));

  useFocusEffect(useCallback(() => {
    if (id && signedIn) loadPot(id, !!state.potDetails[id]?.data);
  }, [id, signedIn]));

  return {
    data: detail?.data ?? fromList ?? null,
    loading: signedOut ? false : (detail?.loading ?? true),
    error: signedOut ? SIGNED_OUT : (detail?.error ?? null),
    reload: useCallback(() => (id ? loadPot(id) : Promise.resolve()), [id]),
  };
}

export interface NewPot extends PayInfo {
  title: string;
  for: string;
  occasion: PotOccasion;
  color: PosterColor;
  goal: number | null;
  currency: Currency;
  deadlineOn: string | null;
  note: string | null;
  ideas: string[];
}

export async function createPot(input: NewPot): Promise<Pot> {
  const pot = await request<Pot>('/pots', { method: 'POST', token: authToken(), body: input });
  putPot(pot);
  return pot;
}

export type PotPatch = Partial<Omit<NewPot, 'ideas'>> & { chosenIdeaId?: number | null };

export async function updatePot(id: string, patch: PotPatch) {
  putPot(await request<Pot>(`/pots/${id}`, { method: 'PATCH', token: authToken(), body: patch }));
}

export async function addPotIdea(id: string, label: string) {
  putPot(await request<Pot>(`/pots/${id}/ideas`, { method: 'POST', token: authToken(), body: { label } }));
}

export async function deletePotIdea(id: string, ideaId: string) {
  putPot(await request<Pot>(`/pots/${id}/ideas/${ideaId}`, { method: 'DELETE', token: authToken() }));
}

export async function deletePot(id: string) {
  await request(`/pots/${id}`, { method: 'DELETE', token: authToken() });
  set((s) => {
    const { [id]: _removed, ...potDetails } = s.potDetails;
    return {
      ...s,
      potDetails,
      pots: s.pots.data ? { ...s.pots, data: s.pots.data.filter((p) => p.id !== id) } : s.pots,
    };
  });
}

/* ---------------------------------------------------------------- Cadeau commun sans soirée (lien) */

const potTokenKey = (code: string) => `viens.pot.${code}`;

function putPotView(code: string, data: PotView) {
  set((s) => ({ ...s, potViews: { ...s.potViews, [code]: { data, loading: false, error: null } } }));
}

async function loadPotView(code: string, quiet = false) {
  set((s) => ({
    ...s,
    potViews: { ...s.potViews, [code]: { ...(s.potViews[code] ?? empty), loading: !quiet, error: null } },
  }));
  try {
    const potToken = await getItem(potTokenKey(code)).catch(() => null);
    putPotView(code, await request<PotView>(`/cagnottes/${code}`, { token: authToken(), potToken }));
  } catch (e) {
    const error = e instanceof ApiError && e.status === 404 ? 'not_found' : message(e);
    set((s) => ({
      ...s,
      potViews: { ...s.potViews, [code]: { ...(s.potViews[code] ?? empty), loading: false, error } },
    }));
  }
}

/** Un cadeau commun ouvert depuis son lien. error vaut 'not_found' si le code n'existe pas. */
export function usePotView(code: string | undefined) {
  const resource = useStore((s) => (code ? s.potViews[code] : undefined));
  const ready = useSession().status !== 'loading';

  useFocusEffect(useCallback(() => {
    if (code && ready) loadPotView(code, !!state.potViews[code]?.data);
  }, [code, ready]));

  return {
    data: resource?.data ?? null,
    loading: resource?.loading ?? true,
    error: resource?.error ?? null,
    reload: useCallback(() => (code ? loadPotView(code) : Promise.resolve()), [code]),
  };
}

/** Rejoindre (prénom), voter et/ou dire combien je mets (0 = je ne mets plus rien). */
export async function contributePot(code: string, body: { name?: string; ideaId?: string | null; amount?: number }) {
  const potToken = await readOrCreateToken(potTokenKey(code));
  const res = await request<{ potToken: string | null; pot: PotView }>(`/cagnottes/${code}/me`, {
    method: 'POST',
    token: authToken(),
    potToken,
    body: { ...body, ideaId: body.ideaId === undefined ? undefined : body.ideaId === null ? null : Number(body.ideaId) },
  });
  if (res.potToken) await setItem(potTokenKey(code), res.potToken);
  putPotView(code, res.pot);
}

/* ---------------------------------------------------------------- Activité */

/** Recharge le fil ; renvoie les données reçues (null en cas d'erreur). */
export async function loadActivity(): Promise<ActivityFeed | null> {
  if (!authToken()) return null;
  set((s) => ({ ...s, activity: { ...s.activity, loading: true, error: null } }));
  try {
    const data = await request<ActivityFeed>('/me/activity', { token: authToken() });
    set((s) => ({ ...s, activity: { data, loading: false, error: null } }));
    return data;
  } catch (e) {
    set((s) => ({ ...s, activity: { ...s.activity, loading: false, error: message(e) } }));
    return null;
  }
}

/** Mon fil d'activité. Rechargé à chaque appel de reload (retour sur l'accueil, ouverture de l'écran). */
export function useActivity() {
  const activity = useStore((s) => s.activity);
  return { ...activity, reload: useCallback(async () => void (await loadActivity()), []) };
}

/** Tout marquer comme lu : la pastille disparaît, les lignes restent en évidence sur l'écran ouvert. */
export async function markActivityRead() {
  await request('/me/activity/read', { method: 'POST', token: authToken() }).catch(() => undefined);
  clearBadge();
  set((s) => (s.activity.data ? { ...s, activity: { ...s.activity, data: { ...s.activity.data, unread: 0 } } } : s));
}

/** Vide le cache (déconnexion). */
export function resetStore() {
  set(() => initialState);
}
