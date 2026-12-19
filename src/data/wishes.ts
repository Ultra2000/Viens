/**
 * Liste d'envies : petites règles de saisie et d'affichage partagées par les écrans.
 */
import { formatDate } from './format';
import { money } from './money';
import type { PosterColor } from '@/theme';
import type { Currency, WishItem, Wishlist, WishlistOccasion } from './types';

/** Les occasions proposées à la création : nom de liste et couleur suggérés. */
export const WISHLIST_OCCASIONS: { id: WishlistOccasion; label: string; title: string; color: PosterColor; hint: string }[] = [
  { id: 'anniversaire', label: 'Anniversaire', title: 'Mon anniversaire', color: 'pink', hint: 'Ton anniversaire, par exemple.' },
  { id: 'noel', label: 'Noël', title: 'Ma liste de Noël', color: 'tangerine', hint: 'Le 25/12, par exemple.' },
  { id: 'naissance', label: 'Naissance', title: 'Liste de naissance', color: 'lilac', hint: 'La date prévue, par exemple.' },
  { id: 'mariage', label: 'Mariage', title: 'Notre liste de mariage', color: 'lime', hint: 'Le jour du mariage.' },
  { id: 'autre', label: 'Autre', title: 'Ma liste d’envies', color: 'lilac', hint: 'Facultatif.' },
];

/** Cadeaux par liste, au plus (comme l'API). */
export const MAX_WISH_ITEMS = 50;

/**
 * « 15/01 » ou « 15/01/2027 » → « 2027-01-15 ».
 * Sans année : la prochaine fois que ce jour arrive (aujourd'hui compris).
 * Renvoie null si la date ne veut rien dire.
 */
export function parseOccasion(input: string, now = new Date()): string | null {
  const match = input.trim().match(/^(\d{1,2})[/.\- ](\d{1,2})(?:[/.\- ](\d{2}|\d{4}))?$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  let year = match[3] ? Number(match[3].length === 2 ? `20${match[3]}` : match[3]) : now.getFullYear();
  const valid = (y: number) => {
    const d = new Date(y, month - 1, day);
    return d.getFullYear() === y && d.getMonth() === month - 1 && d.getDate() === day ? d : null;
  };
  let date = valid(year);
  if (!date) return null;
  if (!match[3]) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (date.getTime() < today.getTime()) {
      year += 1;
      date = valid(year);
      if (!date) return null;
    }
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** « 2027-01-15 » → « 15/01 », pour préremplir le champ. */
export function occasionInput(occasionOn: string | null) {
  if (!occasionOn) return '';
  const [, month, day] = occasionOn.split('-');
  return `${day}/${month}`;
}

/** « Ven. 15 janv. » (la date seule, lue à midi pour ne pas changer de jour avec le fuseau). */
export function occasionLabel(occasionOn: string) {
  return formatDate(`${occasionOn}T12:00:00`);
}

/** « exemple.fr » : le site du lien, pour l'afficher court. */
export function siteOf(url: string) {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0];
}

/** « ~60 € · fnac.com » */
export function wishDetails(item: Pick<WishItem, 'price' | 'url'>, currency: Currency) {
  return [item.price ? `~${money(item.price, currency)}` : null, item.url ? siteOf(item.url) : null].filter(Boolean).join(' · ');
}

/** Lien saisi à la main : on ajoute https:// s'il manque. Vide → null. */
export function normalizeUrl(input: string) {
  const url = input.trim();
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/** « 60 », « 60 € », « 59,90 » → 60 ; « 5 000 », « 5.000 » → 5000. Vide ou illisible → null. */
export function parsePrice(input: string) {
  const digits = input.replace(/[^\d.,]/g, '');
  const n = Number.parseFloat(/^\d{1,3}([.,]\d{3})+$/.test(digits) ? digits.replace(/[.,]/g, '') : digits.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

export function wishShareMessage(w: Pick<Wishlist, 'title' | 'shareUrl' | 'occasionOn'>) {
  const when = w.occasionOn ? ` (${occasionLabel(w.occasionOn)})` : '';
  return `${w.title}${when} : voici ma liste d’envies ! Choisis ce que tu m’offres, ce sera barré pour les autres : ${w.shareUrl}`;
}
