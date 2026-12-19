/**
 * Tirage de cadeaux : thèmes et petits textes partagés par les écrans.
 */
import type { PosterColor } from '@/theme';
import { formatDayMonth, placeLabel } from './format';
import { money } from './money';
import type { GiftExchange, GiftTheme } from './types';

export const GIFT_THEMES: { id: GiftTheme; label: string; title: string; color: PosterColor }[] = [
  { id: 'noel', label: 'Noël', title: 'Noël entre potes', color: 'tangerine' },
  { id: 'bureau', label: 'Fin d’année au bureau', title: 'Secret Santa du bureau', color: 'lilac' },
  { id: 'coloc', label: 'Coloc', title: 'Noël de la coloc', color: 'lime' },
  { id: 'libre', label: 'Libre', title: 'Échange de cadeaux', color: 'pink' },
];

export function themeColor(theme: GiftTheme): PosterColor {
  return GIFT_THEMES.find((t) => t.id === theme)?.color ?? 'tangerine';
}

type GiftSummary = Pick<GiftExchange, 'title' | 'budget' | 'currency' | 'exchangeAt' | 'party'>;

/** « Noël entre potes · 20 € · 24 déc. » */
export function drawSubtitle(g: GiftSummary) {
  return [g.title, g.budget ? money(g.budget, g.currency) : null, g.exchangeAt ? formatDayMonth(g.exchangeAt) : null]
    .filter(Boolean)
    .join(' · ');
}

/** « échange le 24 déc. · Chez Ines » */
export function exchangeLabel(g: GiftSummary) {
  const where = g.party ? placeLabel(g.party.place, g.party.city) : null;
  if (!g.exchangeAt) return where ? `échange : ${where}` : 'date de l’échange à fixer';
  return [`échange le ${formatDayMonth(g.exchangeAt)}`, where].filter(Boolean).join(' · ');
}

/** Message de partage du lien de groupe, éventuellement adressé à quelques prénoms. */
export function drawShareMessage(g: GiftSummary & { shareUrl: string; host: { name: string } }, names: string[] = []) {
  const who = names.length
    ? `${names.join(', ').replace(/, ([^,]*)$/, ' et $1')} : votre tirage vous attend !`
    : `${g.title} : ton tirage de cadeaux t’attend !`;
  const budget = g.budget ? ` Budget : ${money(g.budget, g.currency)}.` : '';
  return `${who}${budget} Choisis ton prénom et découvre à qui tu offres : ${g.shareUrl}`;
}

/** « Lydia », « PayPal »… d'après le lien de paiement ; null si on ne reconnaît pas le service. */
export function paymentLabel(url: string | null) {
  if (!url) return null;
  const host = url.toLowerCase();
  if (host.includes('lydia')) return 'Lydia';
  if (host.includes('paypal')) return 'PayPal';
  if (host.includes('wero')) return 'Wero';
  if (host.includes('leetchi')) return 'Leetchi';
  if (host.includes('lyf')) return 'Lyf';
  if (/\bwave\.com/.test(host)) return 'Wave';
  if (host.includes('twint')) return 'Twint';
  if (host.includes('monzo')) return 'Monzo';
  if (host.includes('venmo')) return 'Venmo';
  return null;
}

/** Les idées triées par votes, et celle en tête (s'il y a au moins un vote). */
export function leadingIdea<T extends { votes: number }>(ideas: T[]) {
  const top = ideas.reduce<T | null>((a, b) => (!a || b.votes > a.votes ? b : a), null);
  return top && top.votes > 0 ? top : null;
}
