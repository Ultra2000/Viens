/**
 * Où en est une soirée dans le temps : à venir, ou terminée.
 */
import type { Guest, Party } from './types';

/** Une soirée compte encore « à venir » jusqu'à 6 h après son début. */
const PARTY_LENGTH_MS = 6 * 3600_000;

/** Date fixée, ou la dernière date proposée tant que le sondage est ouvert. */
export function whenOf(party: Party) {
  return party.at ?? party.dateOptions?.at(-1)?.at ?? null;
}

export function isUpcoming(party: Party, now = Date.now()) {
  const when = whenOf(party);
  return !when || new Date(when).getTime() >= now - PARTY_LENGTH_MS;
}

/** Il a répondu au sondage, encore ouvert, qu'aucune date ne lui va. */
export function noDateSuits(party: Party, guest: Guest) {
  return !party.at && guest.rsvp === null && guest.dateVotes === 0;
}

/** La soirée a commencé (date fixée et atteinte) : on peut y ajouter des photos. */
export function hasStarted(at: string | null, now = Date.now()) {
  return !!at && new Date(at).getTime() <= now;
}

/**
 * La soirée a eu lieu (date fixée et passée) : l'écran de gestion devient « Après la soirée »,
 * et l'invitation ne demande plus qui vient.
 */
export function isOver(party: { at: string | null }, now = Date.now()) {
  return !!party.at && new Date(party.at).getTime() < now - PARTY_LENGTH_MS;
}

/** Personnes en plus qu'un organisateur peut accepter par invité, au plus (comme l'API). */
export const MAX_PLUS_ONES = 5;
