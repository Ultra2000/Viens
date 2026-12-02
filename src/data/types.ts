import type { PosterColor } from '@/theme';

export type Rsvp = 'yes' | 'maybe' | 'no';

export type PartyKind = 'cremaillere' | 'anniv' | 'afterwork' | 'evjf' | 'bde' | 'autre';

export interface Person {
  name: string;
  initials: string;
  color: PosterColor | 'white';
}

export interface Guest extends Person {
  id: string;
  rsvp: Rsvp;
  /** « Vient avec +1 », « Arrive vers 22h »… */
  note?: string;
}

export interface BringItem {
  id: string;
  label: string;
  /** Prénom de l'invité qui l'a pris. */
  takenBy?: string;
}

export interface DateOption {
  id: string;
  /** ISO 8601 */
  at: string;
  votes: number;
}

export interface Party {
  id: string;
  /** Code court du lien d'invitation : viens.fr/c/<code> */
  code: string;
  title: string;
  color: PosterColor;
  kind: PartyKind;
  host: Person;
  /** L'utilisateur connecté organise cette soirée. */
  isHost: boolean;
  /** La réponse de l'utilisateur connecté quand il est invité. */
  me?: { rsvp: Rsvp; bring?: string };
  /** Date fixée (ISO 8601). Absente tant que le sondage est ouvert. */
  at?: string;
  /** Dates proposées au sondage. */
  dateOptions?: DateOption[];
  /** Nombre de personnes ayant répondu au sondage. */
  pollRespondents?: number;
  /** « Chez toi », « Un bar à Bastille »… */
  place?: string;
  city: string;
  /** Adresse exacte, montrée à l'invité seulement après sa réponse. */
  address?: string;
  description?: string;
  bringEnabled: boolean;
  items: BringItem[];
  kittyEnabled: boolean;
  guests: Guest[];
}
