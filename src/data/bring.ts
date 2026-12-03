import type { BringItem, BringTaker } from './types';

/** Idées proposées à l'organisateur pour remplir sa liste en un geste. */
export const BRING_SUGGESTIONS: { label: string; quantity: number }[] = [
  { label: 'Boissons', quantity: 6 },
  { label: 'Chips', quantity: 3 },
  { label: 'Dessert', quantity: 2 },
  { label: 'Glaçons', quantity: 1 },
  { label: 'Pain', quantity: 2 },
  { label: 'Fromage', quantity: 1 },
  { label: 'Salade', quantity: 1 },
  { label: 'Gobelets', quantity: 1 },
];

/** « 2 boissons », « glaçons ». */
export function describe(label: string, quantity: number) {
  const l = label.toLowerCase();
  return quantity > 1 ? `${quantity} ${l}` : l;
}

/** Ce qui reste à trouver sur une ligne. */
export function missingCount(item: BringItem) {
  return Math.max(0, item.quantity - item.reserved);
}

/** « 2 boissons, glaçons » : tout ce qui manque encore, ou null si tout est réservé. */
export function missingSummary(items: BringItem[]) {
  const parts = items.filter((i) => !i.complete).map((i) => describe(i.label, missingCount(i)));
  return parts.length ? parts.join(', ') : null;
}

/** « Awa ×2, Léo » */
export function takersLabel(takers: BringTaker[], me = 'toi') {
  return takers.map((t) => `${t.mine ? me : t.name}${t.quantity > 1 ? ` ×${t.quantity}` : ''}`).join(', ');
}

/** Texte de relance pour ce qui manque, à partager depuis le téléphone. */
export function bringReminder(title: string, items: BringItem[], url: string) {
  const missing = missingSummary(items);
  return missing
    ? `Pour « ${title} », il manque encore : ${missing}. Qui s’en charge ? Réserve ici : ${url}`
    : `Pour « ${title} », tout est réservé, merci à tous !`;
}
