/**
 * Store en mémoire pour le prototype.
 * Chaque fonction exportée correspond à un futur appel d'API :
 * les écrans n'auront pas à changer quand on branchera le serveur.
 */
import { useSyncExternalStore } from 'react';
import type { PosterColor } from '@/theme';
import { initials } from './format';
import { me, mockParties } from './mock';
import type { Party, PartyKind, Rsvp } from './types';

let parties: Party[] = mockParties;
const listeners = new Set<() => void>();

function set(next: Party[]) {
  parties = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function update(id: string, fn: (p: Party) => Party) {
  set(parties.map((p) => (p.id === id ? fn(p) : p)));
}

export function useParties() {
  return useSyncExternalStore(subscribe, () => parties, () => parties);
}

export function useParty(id: string | undefined) {
  return useParties().find((p) => p.id === id);
}

export function usePartyByCode(code: string | undefined) {
  return useParties().find((p) => p.code === code);
}

export interface NewParty {
  title: string;
  color: PosterColor;
  kind: PartyKind;
  /** Une date = date fixe ; plusieurs = sondage. */
  dates: string[];
  poll: boolean;
  where: string;
  bringEnabled: boolean;
  kittyEnabled: boolean;
}

function randomCode() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export function createParty(input: NewParty): Party {
  const id = `p-${Date.now().toString(36)}`;
  const party: Party = {
    id,
    code: randomCode(),
    title: input.title.trim() || 'Ma soirée',
    color: input.color,
    kind: input.kind,
    host: me,
    isHost: true,
    at: input.poll ? undefined : input.dates[0],
    dateOptions: input.poll ? input.dates.map((at, i) => ({ id: `d${i}`, at, votes: 0 })) : undefined,
    pollRespondents: input.poll ? 0 : undefined,
    place: input.where.trim() || 'Chez toi',
    city: input.where.trim() || 'Lieu à préciser',
    bringEnabled: input.bringEnabled,
    kittyEnabled: input.kittyEnabled,
    items: input.bringEnabled
      ? ['Chips', 'Dessert', 'Boissons soft', 'Glaçons'].map((label, i) => ({ id: `i${i}`, label }))
      : [],
    guests: [],
  };
  set([party, ...parties]);
  return party;
}

/** Réponse d'un invité depuis le lien (sans compte). */
export function respond(partyId: string, name: string, rsvp: Rsvp, itemId?: string) {
  const clean = name.trim();
  update(partyId, (p) => ({
    ...p,
    items: p.items.map((it) => (it.id === itemId && !it.takenBy && rsvp === 'yes' ? { ...it, takenBy: clean } : it)),
    guests: [
      {
        id: `g-${Date.now().toString(36)}`,
        name: clean,
        initials: initials(clean),
        color: 'lilac',
        rsvp,
        note: itemId ? `Ramène : ${p.items.find((i) => i.id === itemId)?.label.toLowerCase()}` : "Vient de répondre",
      },
      ...p.guests.filter((g) => g.name.toLowerCase() !== clean.toLowerCase()),
    ],
  }));
}

/** Dispos d'un invité au sondage de dates. */
export function voteDates(partyId: string, optionIds: string[]) {
  update(partyId, (p) => ({
    ...p,
    pollRespondents: (p.pollRespondents ?? 0) + 1,
    dateOptions: p.dateOptions?.map((o) => (optionIds.includes(o.id) ? { ...o, votes: o.votes + 1 } : o)),
  }));
}
